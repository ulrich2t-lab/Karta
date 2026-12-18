import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  ImagePlus,
  MapPin,
  MessageCircle,
  Palette,
  Plus,
  Printer,
  Redo2,
  Save,
  Share2,
  Trash2,
  Type,
  Undo2,
  Users,
} from 'lucide-react';
import { HARMONIOUS_PALETTES, READY_TEXT_PRESETS } from '../data/templates.ts';
import {
  ContentLanguage,
  DesignElement,
  DesignProject,
  FORMAT_SPECS,
  FormatKey,
  GuestRecord,
  OccasionType,
  UserAccount,
} from '../types/karta.ts';
import {
  compressUploadedImage,
  renderProjectToBlob,
  renderProjectToPrintPdfBlob,
  runPreflightChecks,
} from '../utils/canvasRenderer.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface EditorViewProps {
  project: DesignProject;
  user: UserAccount | null;
  authToken: string | null;
  onChangeProject: (next: DesignProject) => void;
  onSaveToAccount: (proj: DesignProject) => Promise<void>;
  onDuplicateProject: (proj: DesignProject) => void;
  onOpenPrintOrder: (proj: DesignProject) => void;
  onOpenPricing: () => void;
  onOpenAuth: () => void;
  onOpenPublicPreview: (projectId: string, guestToken?: string) => void;
}

type EditorTab = 'contenu' | 'style' | 'export' | 'invites';
const VALID_EDITOR_TABS: ReadonlySet<EditorTab> = new Set([
  'contenu',
  'style',
  'export',
  'invites',
]);

export const EditorView: React.FC<EditorViewProps> = ({
  project,
  user,
  authToken,
  onChangeProject,
  onSaveToAccount,
  onDuplicateProject,
  onOpenPrintOrder,
  onOpenPricing,
  onOpenAuth,
  onOpenPublicPreview,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>(() => {
    try {
      const saved = localStorage.getItem('karta_editor_tab') as EditorTab | null;
      if (saved && VALID_EDITOR_TABS.has(saved)) return saved;
    } catch {
      // ignore
    }
    return 'contenu';
  });
  useEffect(() => {
    try {
      localStorage.setItem('karta_editor_tab', activeTab);
    } catch {
      // ignore
    }
  }, [activeTab]);
  const [selectedId, setSelectedId] = useState<string | null>(
    project.elements[0]?.id ?? null
  );
  const [history, setHistory] = useState<DesignProject[]>([]);
  const [future, setFuture] = useState<DesignProject[]>([]);
  const [showGuides, setShowGuides] = useState(true);
  const [cmykPreview, setCmykPreview] = useState(false);
  const [mockupMode, setMockupMode] = useState<'none' | 'table' | 'hand'>('none');
  const [showTutorial, setShowTutorial] = useState<boolean>(() => {
    try {
      return localStorage.getItem('karta_editor_tutorial_seen') !== '1';
    } catch {
      return true;
    }
  });
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastExport, setLastExport] = useState<{
    url: string;
    filename: string;
    label: string;
  } | null>(null);
  const lastExportUrlRef = useRef<string | null>(null);

  // Guests & RSVP state
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [newGuestName, setNewGuestName] = useState('');
  const [newGuestPhone, setNewGuestPhone] = useState('');
  const [newGuestTable, setNewGuestTable] = useState('');
  const [csvImportText, setCsvImportText] = useState('');
  const [showCsvImport, setShowCsvImport] = useState(false);

  const isPaidPro = user?.plan === 'pro' || user?.plan === 'mega_pro' || user?.role === 'admin';

  useEffect(() => {
    return () => {
      if (lastExportUrlRef.current) {
        URL.revokeObjectURL(lastExportUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!project.elements.some((e) => e.id === selectedId)) {
      setSelectedId(project.elements[0]?.id ?? null);
    }
  }, [project.elements, selectedId]);

  useEffect(() => {
    if (!authToken || !project.id.startsWith('prj_')) return;
    fetch(`/api/projects/${encodeURIComponent(project.id)}/guests`, {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.guests) setGuests(data.guests);
      })
      .catch(() => undefined);
  }, [authToken, project.id]);

  const preflight = useMemo(() => runPreflightChecks(project), [project]);

  const commitChange = (updater: (prev: DesignProject) => DesignProject) => {
    const next = {
      ...updater(project),
      updatedAt: new Date().toISOString(),
    };
    setHistory((h) => [...h.slice(-24), project]);
    setFuture([]);
    onChangeProject(next);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [project, ...f]);
    onChangeProject(prev);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, project]);
    onChangeProject(next);
  };

  const selectedElement = project.elements.find((e) => e.id === selectedId) ?? null;

  const updateSelectedElement = (patch: Partial<DesignElement>) => {
    if (!selectedElement) return;
    commitChange((p) => ({
      ...p,
      elements: p.elements.map((el) =>
        el.id === selectedElement.id ? { ...el, ...patch } : el
      ),
    }));
  };

  const handleFormatChange = (formatKey: FormatKey) => {
    const spec = FORMAT_SPECS[formatKey];
    commitChange((p) => ({
      ...p,
      formatKey,
      widthCm: spec.widthCm,
      heightCm: spec.heightCm,
    }));
  };

  const handleLanguageAndPreset = (lang: ContentLanguage, applyText: boolean) => {
    const preset = READY_TEXT_PRESETS[project.occasion]?.[lang];
    commitChange((p) => ({
      ...p,
      language: lang,
      elements: p.elements.map((el, idx) => {
        if (el.kind !== 'text') return el;
        const updatedFont = lang === 'ar' ? 'Amiri' : el.fontFamily === 'Amiri' ? 'Plus Jakarta Sans' : el.fontFamily;
        if (!applyText || !preset) {
          return { ...el, fontFamily: updatedFont };
        }
        if (idx === 0) return { ...el, text: preset.subtitle, fontFamily: updatedFont };
        if (idx === 1) return { ...el, text: preset.headline, fontFamily: updatedFont };
        if (idx === 2) return { ...el, text: preset.body, fontFamily: updatedFont };
        return { ...el, fontFamily: updatedFont };
      }),
    }));
  };

  const handleAddTextBlock = () => {
    const newEl: DesignElement = {
      id: `el_${Date.now()}`,
      kind: 'text',
      label: 'Nouveau texte',
      text: project.language === 'ar' ? 'نص جديد' : 'Information complémentaire',
      xPct: 50,
      yPct: 88,
      widthPct: 76,
      fontSizePt: 11,
      fontFamily: project.language === 'ar' ? 'Amiri' : 'Plus Jakarta Sans',
      color: project.palette.textPrimary,
      align: 'center',
      fontWeight: '400',
    };
    commitChange((p) => ({ ...p, elements: [...p.elements, newEl] }));
    setSelectedId(newEl.id);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusyMessage('Compression automatique de l’image...');
    try {
      const { dataUrl, width, height } = await compressUploadedImage(file);
      const imgEl: DesignElement = {
        id: `img_${Date.now()}`,
        kind: 'image',
        label: file.name.slice(0, 24),
        imageUrl: dataUrl,
        imageWidthPx: width,
        imageHeightPx: height,
        xPct: 50,
        yPct: 24,
        widthPct: 24,
        fontSizePt: 12,
        fontFamily: 'Plus Jakarta Sans',
        color: '#000000',
        align: 'center',
        fontWeight: '400',
      };
      commitChange((p) => ({ ...p, elements: [...p.elements, imgEl] }));
      setSelectedId(imgEl.id);
      setStatusNotice(`Photo ajoutée et optimisée (${width}×${height} px).`);
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Erreur d’import.');
    } finally {
      setBusyMessage(null);
      e.target.value = '';
    }
  };

  const buildSafeFilename = (ext: string) => {
    const slug = (project.title || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return `${slug || 'creation-karta-service'}.${ext}`;
  };

  const triggerBlobDownload = (blob: Blob, filename: string, label: string) => {
    if (lastExportUrlRef.current) {
      URL.revokeObjectURL(lastExportUrlRef.current);
    }
    const url = URL.createObjectURL(blob);
    lastExportUrlRef.current = url;
    setLastExport({ url, filename, label });

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      if (a.parentNode) {
        a.parentNode.removeChild(a);
      }
    }, 150);
  };

  const handleExportImage = async (format: 'png' | 'jpeg') => {
    setExportError(null);
    setBusyMessage(`Génération ${format.toUpperCase()}...`);
    try {
      const blob = await renderProjectToBlob(project, {
        format,
        dpi: isPaidPro ? 300 : 150,
        includeBleed3mm: false,
        includeWatermark: !isPaidPro,
        cmykSimulation: cmykPreview,
      });
      const ext = format === 'jpeg' ? 'jpg' : 'png';
      const filename = buildSafeFilename(ext);
      const notice = isPaidPro
        ? `Export ${format.toUpperCase()} HD sans filigrane prêt.`
        : `Export ${format.toUpperCase()} gratuit (avec filigrane) prêt.`;
      triggerBlobDownload(blob, filename, notice);
      setStatusNotice(notice);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? `Échec de l’export image : ${err.message}`
          : 'Échec de l’export image.';
      setExportError(msg);
      setStatusNotice(msg);
    } finally {
      setBusyMessage(null);
    }
  };

  const handleExportPrintPdf = async () => {
    setExportError(null);
    setBusyMessage('Préparation du PDF 300 DPI avec fond perdu 3 mm...');
    try {
      const blob = await renderProjectToPrintPdfBlob(project, {
        includeWatermark: !isPaidPro,
        cmykSimulation: cmykPreview,
      });
      const filename = buildSafeFilename('pdf').replace(/\.pdf$/, '-300dpi-fond-perdu.pdf');
      const notice = isPaidPro
        ? 'PDF 300 DPI (fond perdu 3 mm + traits de coupe) prêt.'
        : 'PDF 300 DPI gratuit (avec filigrane + fond perdu 3 mm) prêt.';
      triggerBlobDownload(blob, filename, notice);
      setStatusNotice(notice);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? `Impossible de générer le PDF : ${err.message}`
          : 'Impossible de générer le PDF pour le moment.';
      setExportError(msg);
      setStatusNotice(msg);
    } finally {
      setBusyMessage(null);
    }
  };

  const handleSaveCloud = async () => {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    setBusyMessage('Enregistrement dans votre espace...');
    try {
      await onSaveToAccount(project);
      setStatusNotice('Création enregistrée dans « Mes créations ».');
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Erreur d’enregistrement.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleAddGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGuestName.trim()) return;
    if (!authToken || !project.id.startsWith('prj_')) {
      setStatusNotice('Enregistrez d’abord votre création pour gérer la liste des invités.');
      return;
    }
    const resp = await fetch(`/api/projects/${encodeURIComponent(project.id)}/guests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        name: newGuestName,
        phone: newGuestPhone,
        tableName: newGuestTable,
      }),
    });
    if (resp.ok) {
      const data = await resp.json();
      setGuests((g) => [...data.guests, ...g]);
      setNewGuestName('');
      setNewGuestPhone('');
      setNewGuestTable('');
    }
  };

  const handleImportCsvGuests = async () => {
    if (!csvImportText.trim() || !authToken || !project.id.startsWith('prj_')) {
      setStatusNotice('Enregistrez le projet et collez vos lignes (Nom, Téléphone, Table).');
      return;
    }
    const parsed = csvImportText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, phone, tableName] = line.split(/[;,|\t]/).map((s) => s.trim());
        return { name, phone: phone ?? '', tableName: tableName ?? '' };
      })
      .filter((r) => r.name);

    const resp = await fetch(`/api/projects/${encodeURIComponent(project.id)}/guests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ guests: parsed }),
    });
    if (resp.ok) {
      const data = await resp.json();
      setGuests((g) => [...data.guests, ...g]);
      setCsvImportText('');
      setShowCsvImport(false);
      setStatusNotice(`${data.guests.length} invité(s) importé(s).`);
    }
  };

  const shareBaseUrl = `${window.location.origin}/?invite=${encodeURIComponent(project.id)}`;

  const handleWhatsAppShare = (guest?: GuestRecord) => {
    const link = guest
      ? `${shareBaseUrl}&guest=${encodeURIComponent(guest.personalToken)}`
      : shareBaseUrl;
    const prefix = guest ? `Bonjour ${guest.name}, ` : 'Bonjour, ';
    const msg = `${prefix}vous êtes invité(e) à « ${project.title} ». Consultez l’invitation et confirmez votre présence en un clic : ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleSmsShare = (guest?: GuestRecord) => {
    const link = guest
      ? `${shareBaseUrl}&guest=${encodeURIComponent(guest.personalToken)}`
      : shareBaseUrl;
    const msg = `Invitation « ${project.title} » : ${link}`;
    window.location.href = `sms:${guest?.phone ?? ''}?body=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Guided First-Time Tutorial */}
      {showTutorial && (
        <div className="rounded-2xl border border-stone-200 bg-[#F3EFE6] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-stone-950">
              Guide rapide en 3 étapes
            </div>
            <p className="text-xs text-stone-700">
              1. Touchez un texte sur la carte pour le modifier · 2. Ajustez la langue, les
              couleurs et le format · 3. Téléchargez pour WhatsApp ou en PDF 300 DPI.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowTutorial(false);
              try {
                localStorage.setItem('karta_editor_tutorial_seen', '1');
              } catch {
                // ignore
              }
            }}
            className="rounded-lg bg-[#1F1863] px-4 py-2 text-xs font-semibold text-white hover:bg-[#16104B] whitespace-nowrap shrink-0 min-h-[40px]"
          >
            Fermer le guide
          </button>
        </div>
      )}

      {/* Editor Top Toolbar */}
      <div className="rounded-2xl border border-stone-200/90 bg-white p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <input
            aria-label="Titre du projet"
            type="text"
            value={project.title}
            onChange={(e) => commitChange((p) => ({ ...p, title: e.target.value }))}
            className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-950 w-44 sm:w-64 focus:outline-none focus:ring-2 focus:ring-[#1F1863]"
          />
          <span className="hidden md:inline text-xs text-stone-500 whitespace-nowrap">
            Sauvegarde locale active
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            title="Annuler"
            className="inline-flex items-center justify-center rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40 min-h-[40px]"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={future.length === 0}
            title="Refaire"
            className="inline-flex items-center justify-center rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40 min-h-[40px]"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              onDuplicateProject(project);
              setStatusNotice('Projet dupliqué dans un nouveau brouillon.');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 min-h-[40px] whitespace-nowrap shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            Dupliquer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('export')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F1863]/25 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-[#1F1863] hover:bg-indigo-100 min-h-[40px] whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Télécharger
          </button>
          <button
            type="button"
            onClick={handleSaveCloud}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1F1863] transition-colors min-h-[40px] whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {authToken ? 'Enregistrer' : 'Sauvegarder (Compte)'}
          </button>
        </div>
      </div>

      {(busyMessage || statusNotice) && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 flex items-center justify-between gap-3">
          <span>{busyMessage ?? statusNotice}</span>
          {statusNotice && !busyMessage && (
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-slate-500 hover:text-slate-900"
            >
              Fermer
            </button>
          )}
        </div>
      )}

      {/* Main Split Workspace: Canvas on Left/Top, Controls on Right/Bottom */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Preview Stage */}
        <div className="lg:col-span-6 space-y-3 lg:sticky lg:top-20">
          <div className="rounded-2xl border border-stone-200/90 bg-white p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-xs">
              <div className="font-mono text-stone-600 tabular-nums">
                {project.widthCm} × {project.heightCm} cm · 300 DPI
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGuides((v) => !v)}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition-colors whitespace-nowrap shrink-0 ${
                    showGuides ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  Repères 3mm
                </button>
                <button
                  type="button"
                  onClick={() => setCmykPreview((v) => !v)}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition-colors whitespace-nowrap shrink-0 ${
                    cmykPreview ? 'bg-amber-700 text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  Aperçu CMJN
                </button>
                <select
                  aria-label="Mode d'aperçu"
                  value={mockupMode}
                  onChange={(e) => setMockupMode(e.target.value as 'none' | 'table' | 'hand')}
                  className="rounded-md border border-stone-200 bg-stone-50 px-2 py-1.5 text-xs font-medium text-stone-800"
                >
                  <option value="none">Vue édition</option>
                  <option value="table">Carte posée</option>
                  <option value="hand">Ticket / Soirée</option>
                </select>
              </div>
            </div>

            <div className="relative rounded-xl bg-atelier-stage p-4 sm:p-6">
              <span className="pointer-events-none absolute top-2.5 left-2.5 w-3 h-3 border-t border-l border-stone-400/70" />
              <span className="pointer-events-none absolute top-2.5 right-2.5 w-3 h-3 border-t border-r border-stone-400/70" />
              <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-3 h-3 border-b border-l border-stone-400/70" />
              <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-3 h-3 border-b border-r border-stone-400/70" />
              <div className="mx-auto max-w-[400px]">
                <DesignPreviewCard
                  widthCm={project.widthCm}
                  heightCm={project.heightCm}
                  language={project.language}
                  palette={project.palette}
                  elements={project.elements}
                  selectedElementId={mockupMode === 'none' ? selectedId : null}
                  onSelectElement={(id) => {
                    setSelectedId(id);
                    setActiveTab('contenu');
                  }}
                  showGuides={showGuides && mockupMode === 'none'}
                  showWatermark={!isPaidPro}
                  cmykPreview={cmykPreview}
                  realisticMockup={mockupMode}
                />
              </div>
            </div>

            {showGuides && mockupMode === 'none' && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-stone-500">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0.5 border-t border-dashed border-rose-500" />
                  Coupe & fond perdu (3 mm)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0.5 border-t border-dotted border-emerald-600" />
                  Zone de sécurité texte
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Control Tabs */}
        <div className="lg:col-span-6 space-y-4">
          {/* Segmented Navigation */}
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-stone-200/70 p-1">
            {(
              [
                { id: 'contenu', label: 'Textes', Icon: Type },
                { id: 'style', label: 'Style', Icon: Palette },
                { id: 'export', label: 'Export', Icon: Download },
                { id: 'invites', label: 'Invités', Icon: Users },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 px-2 text-xs font-semibold transition-colors min-h-[44px] ${
                  activeTab === id
                    ? 'bg-white text-[#1F1863] shadow-sm'
                    : 'text-stone-600 hover:text-stone-950'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          {/* TAB 1: CONTENU & PLACEMENT */}
          {activeTab === 'contenu' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5">
              {/* Element selector & add controls */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Éléments de la carte
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddTextBlock}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[36px]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Texte
                    </button>
                    <label className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer min-h-[36px]">
                      <ImagePlus className="w-3.5 h-3.5" />
                      Photo / Logo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleUploadImage}
                      />
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {project.elements.map((el) => (
                    <button
                      key={el.id}
                      type="button"
                      onClick={() => setSelectedId(el.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors min-h-[36px] ${
                        selectedId === el.id
                          ? 'bg-indigo-800 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {el.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Element Editor */}
              {selectedElement && (
                <div className="space-y-4 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">
                      Modifier : {selectedElement.label}
                    </span>
                    {project.elements.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          commitChange((p) => ({
                            ...p,
                            elements: p.elements.filter((e) => e.id !== selectedElement.id),
                          }));
                          setSelectedId(null);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Supprimer
                      </button>
                    )}
                  </div>

                  {selectedElement.kind === 'text' && (
                    <>
                      <textarea
                        rows={3}
                        dir={project.language === 'ar' ? 'rtl' : 'ltr'}
                        value={selectedElement.text ?? ''}
                        onChange={(e) => updateSelectedElement({ text: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      />

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Police
                          </label>
                          <select
                            value={selectedElement.fontFamily}
                            onChange={(e) =>
                              updateSelectedElement({
                                fontFamily: e.target.value as DesignElement['fontFamily'],
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 min-h-[40px]"
                          >
                            <option value="Playfair Display">Playfair Display (Élégant)</option>
                            <option value="Bricolage Grotesque">Bricolage (Moderne)</option>
                            <option value="Plus Jakarta Sans">Plus Jakarta (Lisible)</option>
                            <option value="Amiri">Amiri (Arabe RTL)</option>
                            <option value="JetBrains Mono">JetBrains Mono (Ticket)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Couleur du texte
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={selectedElement.color}
                              onChange={(e) => updateSelectedElement({ color: e.target.value })}
                              className="h-10 w-12 rounded border border-slate-300 cursor-pointer"
                            />
                            <span className="font-mono text-xs text-slate-600">
                              {selectedElement.color}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Taille ({selectedElement.fontSizePt} pt)
                          </label>
                          <input
                            type="range"
                            min={7}
                            max={42}
                            value={selectedElement.fontSizePt}
                            onChange={(e) =>
                              updateSelectedElement({ fontSizePt: Number(e.target.value) })
                            }
                            className="w-full accent-indigo-800"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Alignement
                          </label>
                          <div className="grid grid-cols-3 gap-1">
                            {(['left', 'center', 'right'] as const).map((al) => (
                              <button
                                key={al}
                                type="button"
                                onClick={() => updateSelectedElement({ align: al })}
                                className={`rounded-lg py-2 text-xs font-medium border ${
                                  selectedElement.align === al
                                    ? 'border-indigo-800 bg-indigo-50 text-indigo-900'
                                    : 'border-slate-200 bg-white text-slate-600'
                                }`}
                              >
                                {al === 'left' ? 'Gauche' : al === 'center' ? 'Centre' : 'Droite'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Free positioning sliders for mobile & desktop */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Position X ({selectedElement.xPct}%)
                      </label>
                      <input
                        type="range"
                        min={10}
                        max={90}
                        value={selectedElement.xPct}
                        onChange={(e) => updateSelectedElement({ xPct: Number(e.target.value) })}
                        className="w-full accent-indigo-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Position Y ({selectedElement.yPct}%)
                      </label>
                      <input
                        type="range"
                        min={8}
                        max={92}
                        value={selectedElement.yPct}
                        onChange={(e) => updateSelectedElement({ yPct: Number(e.target.value) })}
                        className="w-full accent-indigo-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Largeur ({selectedElement.widthPct}%)
                      </label>
                      <input
                        type="range"
                        min={15}
                        max={92}
                        value={selectedElement.widthPct}
                        onChange={(e) =>
                          updateSelectedElement({ widthPct: Number(e.target.value) })
                        }
                        className="w-full accent-indigo-800"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Multilingual + Ready-to-use Texts */}
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Langue & textes prêts à l’emploi
                  </span>
                  <select
                    aria-label="Occasion du texte"
                    value={project.occasion}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        occasion: e.target.value as OccasionType,
                      }))
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium"
                  >
                    <option value="concert_gala">Concert &amp; Gala</option>
                    <option value="festival">Festival &amp; Plein Air</option>
                    <option value="soiree_club">Soirée DJ &amp; Clubbing</option>
                    <option value="gaming_esport">Gaming &amp; E-Sport</option>
                    <option value="cinema_humour">Cinéma &amp; Stand-Up</option>
                    <option value="mariage">Mariage</option>
                    <option value="bapteme">Baptême</option>
                    <option value="anniversaire">Anniversaire</option>
                    <option value="tabaski">Tabaski</option>
                    <option value="noel">Noël</option>
                    <option value="nouvel_an">Nouvel An</option>
                  </select>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      { code: 'fr', label: 'FR' },
                      { code: 'en', label: 'EN' },
                      { code: 'ha', label: 'Haoussa' },
                      { code: 'dz', label: 'Zarma' },
                      { code: 'ar', label: 'عربي' },
                    ] as const
                  ).map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => handleLanguageAndPreset(l.code, false)}
                      className={`rounded-lg py-2 text-xs font-semibold border transition-colors min-h-[40px] ${
                        project.language === l.code
                          ? 'border-indigo-800 bg-indigo-50 text-indigo-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleLanguageAndPreset(project.language, true)}
                  className="w-full rounded-xl border border-indigo-200 bg-indigo-50/70 py-2.5 text-xs font-semibold text-indigo-900 hover:bg-indigo-100 transition-colors min-h-[44px]"
                >
                  Insérer un texte prêt à l’emploi ({project.occasion} · {project.language.toUpperCase()})
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: STYLE & FORMATS */}
          {activeTab === 'style' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Format d’impression
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(Object.keys(FORMAT_SPECS) as FormatKey[]).map((fk) => {
                    const spec = FORMAT_SPECS[fk];
                    return (
                      <button
                        key={fk}
                        type="button"
                        onClick={() => handleFormatChange(fk)}
                        className={`text-left rounded-xl border p-3 transition-colors min-h-[48px] ${
                          project.formatKey === fk
                            ? 'border-indigo-800 bg-indigo-50/60'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-900">{spec.label}</div>
                        <div className="text-[11px] text-slate-500">{spec.product}</div>
                      </button>
                    );
                  })}
                </div>

                {project.formatKey === 'custom' && (
                  <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 border border-slate-200">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Largeur (5–40 cm)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={40}
                        step={0.5}
                        value={project.widthCm}
                        onChange={(e) =>
                          commitChange((p) => ({
                            ...p,
                            widthCm: Math.max(5, Math.min(40, Number(e.target.value) || 12)),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Hauteur (4–50 cm)
                      </label>
                      <input
                        type="number"
                        min={4}
                        max={50}
                        step={0.5}
                        value={project.heightCm}
                        onChange={(e) =>
                          commitChange((p) => ({
                            ...p,
                            heightCm: Math.max(4, Math.min(50, Number(e.target.value) || 18)),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Palettes pré-harmonisées
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {HARMONIOUS_PALETTES.map((pal) => (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() =>
                        commitChange((p) => ({
                          ...p,
                          palette: { ...pal },
                          elements: p.elements.map((el, idx) =>
                            el.kind !== 'text'
                              ? el
                              : {
                                  ...el,
                                  color:
                                    idx === 0
                                      ? pal.accent
                                      : idx === 1
                                        ? pal.textPrimary
                                        : pal.textSecondary,
                                }
                          ),
                        }))
                      }
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors min-h-[48px] ${
                        project.palette.id === pal.id
                          ? 'border-indigo-800 bg-indigo-50/50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="h-7 w-7 rounded-lg border border-slate-300 shrink-0 flex items-center justify-center"
                        style={{ backgroundColor: pal.background }}
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: pal.accent }}
                        />
                      </span>
                      <span className="text-xs font-medium text-slate-900">{pal.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: EXPORT & CONTRÔLE AUTOMATIQUE */}
          {activeTab === 'export' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5">
              {/* Preflight checklist */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Contrôle automatique avant export
                </h3>

                <div className="space-y-2 text-xs">
                  <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 border border-slate-200">
                    {preflight.safeZoneOk ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold text-slate-900">
                        Zone de sécurité (3–5 mm)
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        {preflight.safeZoneOk
                          ? 'Tous les textes et éléments restent à bonne distance des bords de coupe.'
                          : preflight.safeZoneWarnings.join(' ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 border border-slate-200">
                    {preflight.imageResOk ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold text-slate-900">
                        Résolution & polices intégrées
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        {preflight.imageResOk
                          ? 'Résolution optimale pour 300 DPI. Polices vectorielles intégrées au PDF.'
                          : preflight.imageWarnings.join(' ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 border border-slate-200">
                    {!preflight.cmykWarning ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1">
                      <div className="font-semibold text-slate-900">
                        Conversion couleurs CMJN
                      </div>
                      <p className="text-slate-600 mt-0.5">{preflight.cmykMessage}</p>
                      <button
                        type="button"
                        onClick={() => setCmykPreview((v) => !v)}
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-800 hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {cmykPreview ? 'Désactiver l’aperçu CMJN' : 'Prévisualiser en CMJN'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Export Actions */}
              <div className="border-t border-slate-100 pt-4 space-y-3">
                {!isPaidPro && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-indigo-950">
                      <span className="font-semibold">Offre Gratuite :</span> téléchargement PNG,
                      JPG et PDF inclus (avec filigrane Karta Service). Passez à{' '}
                      <strong>Pro</strong> pour exporter sans filigrane.
                    </div>
                    <button
                      type="button"
                      onClick={onOpenPricing}
                      className="rounded-lg bg-[#231B6B] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 min-h-[40px]"
                    >
                      Débloquer Pro
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={Boolean(busyMessage)}
                    onClick={() => handleExportImage('png')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60 min-h-[48px]"
                  >
                    <Download className="w-4 h-4 text-[#231B6B]" />
                    PNG léger (WhatsApp)
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyMessage)}
                    onClick={() => handleExportImage('jpeg')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60 min-h-[48px]"
                  >
                    <Download className="w-4 h-4 text-[#231B6B]" />
                    JPG Réseaux sociaux
                  </button>
                </div>

                <button
                  type="button"
                  disabled={Boolean(busyMessage)}
                  onClick={handleExportPrintPdf}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#231B6B] px-4 py-3.5 text-sm font-semibold text-white hover:bg-[#1A1452] disabled:opacity-60 min-h-[48px]"
                >
                  <FileText className="w-4 h-4" />
                  Télécharger PDF 300 DPI (fond perdu 3 mm + traits de coupe)
                </button>

                {busyMessage && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-medium text-indigo-950">
                    {busyMessage}
                  </div>
                )}

                {exportError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                    {exportError}
                  </div>
                )}

                {lastExport && !busyMessage && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-950">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>{lastExport.label}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={lastExport.url}
                        download={lastExport.filename}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 min-h-[38px]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Enregistrer ({lastExport.filename})
                      </a>
                      <a
                        href={lastExport.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100/60 min-h-[38px]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Ouvrir le fichier
                      </a>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onOpenPrintOrder(project)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3.5 text-sm font-semibold text-white hover:bg-slate-800 min-h-[48px]"
                >
                  <Printer className="w-4 h-4" />
                  Commander l’impression chez un partenaire
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: PARTAGE WHATSAPP, GOOGLE MAPS & SUIVI INVITÉS (RSVP) */}
          {activeTab === 'invites' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5">
              {/* Location & Google Maps */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Page d’invitation numérique & plan d’accès
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="date"
                    value={project.eventDate ?? ''}
                    onChange={(e) =>
                      commitChange((p) => ({ ...p, eventDate: e.target.value }))
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs min-h-[40px]"
                  />
                  <input
                    type="text"
                    placeholder="Lieu (ex: Salle Prestige, Niamey)"
                    value={project.eventVenue ?? ''}
                    onChange={(e) =>
                      commitChange((p) => ({ ...p, eventVenue: e.target.value }))
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs min-h-[40px]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
                  <input
                    type="url"
                    placeholder="Lien Google Maps (https://maps.google.com/?q=...)"
                    value={project.mapsUrl ?? ''}
                    onChange={(e) => commitChange((p) => ({ ...p, mapsUrl: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs min-h-[40px]"
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleWhatsAppShare()}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 min-h-[44px]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Partager sur WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSmsShare()}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 min-h-[44px]"
                  >
                    <Share2 className="w-4 h-4" />
                    Envoyer par SMS
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!project.id.startsWith('prj_')) {
                        setStatusNotice(
                          'Enregistrez votre projet dans votre compte pour activer le lien RSVP public.'
                        );
                        return;
                      }
                      onOpenPublicPreview(project.id);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-900 min-h-[44px]"
                  >
                    <Eye className="w-4 h-4" />
                    Voir la page invité
                  </button>
                </div>
              </div>

              {/* Guest List & Personalized Links */}
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-900">
                    Liste des invités & liens personnalisés ({guests.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowCsvImport((v) => !v)}
                    className="text-xs font-semibold text-indigo-800 hover:underline"
                  >
                    {showCsvImport ? 'Masquer l’import' : 'Importer Excel / CSV'}
                  </button>
                </div>

                {showCsvImport && (
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-200 space-y-2">
                    <textarea
                      rows={3}
                      placeholder="Collez une ligne par invité : Nom; Téléphone; Table"
                      value={csvImportText}
                      onChange={(e) => setCsvImportText(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleImportCsvGuests}
                      className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
                    >
                      Importer la liste
                    </button>
                  </div>
                )}

                <form onSubmit={handleAddGuest} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    placeholder="Nom invité"
                    value={newGuestName}
                    onChange={(e) => setNewGuestName(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs min-h-[40px]"
                  />
                  <input
                    type="tel"
                    placeholder="Téléphone"
                    value={newGuestPhone}
                    onChange={(e) => setNewGuestPhone(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs min-h-[40px]"
                  />
                  <input
                    type="text"
                    placeholder="Table (optionnel)"
                    value={newGuestTable}
                    onChange={(e) => setNewGuestTable(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs min-h-[40px]"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-indigo-800 px-3 py-2 text-xs font-semibold text-white min-h-[40px]"
                  >
                    Ajouter
                  </button>
                </form>

                {guests.length > 0 && (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {guests.map((g) => (
                      <div
                        key={g.id}
                        className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {g.name}
                            {g.tableName ? ` · ${g.tableName}` : ''}
                          </div>
                          <div className="text-slate-500">
                            {g.phone || 'Sans numéro'} ·{' '}
                            <span
                              className={
                                g.rsvpStatus === 'confirmed'
                                  ? 'text-emerald-700 font-semibold'
                                  : g.rsvpStatus === 'declined'
                                    ? 'text-rose-700 font-semibold'
                                    : 'text-amber-700 font-semibold'
                              }
                            >
                              {g.rsvpStatus === 'confirmed'
                                ? 'Confirmé'
                                : g.rsvpStatus === 'declined'
                                  ? 'Décliné'
                                  : 'En attente'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleWhatsAppShare(g)}
                            className="rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            WhatsApp perso
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenPublicPreview(project.id, g.personalToken)}
                            className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-200"
                          >
                            Aperçu
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
