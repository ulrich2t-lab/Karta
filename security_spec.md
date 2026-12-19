# Security Specification — Karta Services (Firestore)

## 1. Data Invariants
1. Every document under `/users/{userId}` (profile, projects, guestLists, receipts) is strictly private to `request.auth.uid == userId` or verified admin (`request.auth.token.email == 'ulrich2t@gmail.com' && request.auth.token.email_verified == true` or doc in `/admins/{uid}`).
2. No user can spoof `uid` or `ownerId` during `create` or mutate `uid`, `ownerId`, or `createdAt` during `update`.
3. Every ID path segment (`userId`, `projectId`, `listId`, `receiptId`, `invitationId`, `rsvpId`) matches `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
4. User profiles cannot self-upgrade `plan` to `'pro'` without a companion receipt document created synchronously in the same batch (`existsAfter`).
5. `publicInvitations` permits single-document `get` (link sharing) but strictly forbids `list` scraping.
6. `rsvps` allow validated public `create` against an existing parent `publicInvitations/{invitationId}`, while `read`/`list`/`delete` are strictly restricted to the invitation owner or admin.
7. All timestamps (`createdAt`, `updatedAt`) match `request.time` on creation/update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-user profile read**: User B requests `get /users/userA`.
2. **Cross-user guestList scrape**: User B executes `list /users/userA/guestLists`.
3. **Spoofed ownerId on project create**: User A creates `/users/userA/projects/p1` with `ownerId: "userB"`.
4. **Shadow field on user profile create**: User A creates `/users/userA` with extra field `isAdmin: true`.
5. **Direct self-upgrade to Pro without receipt**: User A updates `/users/userA` setting `plan: "pro"` with no `lastReceiptId` or receipt write.
6. **Admin email spoofing (unverified email)**: Attacker sets `email: "ulrich2t@gmail.com"` with `email_verified: false` to mutate `/config/pricing`.
7. **Poisoned giant ID**: User A creates `/users/userA/projects/<200-char string>`.
8. **Forged createdAt timestamp**: User A creates `/users/userA/projects/p2` with `createdAt: "2010-01-01"`.
9. **Immutable ownerId hijack**: User A updates `/users/userA/projects/p1` changing `ownerId` to `"userB"`.
10. **Public invitation list scrape**: Anonymous visitor executes `list /publicInvitations`.
11. **Oversized RSVP payload**: Anonymous visitor creates RSVP with `message` > 240 chars.
12. **Reading another host's RSVPs**: User B lists `/publicInvitations/invA/rsvps`.
