# Cadence Security Specification

## 1. Data Invariants
1. A `UserProfile` document at `/users/{userId}` may only be created, read, or updated by the verified authenticated user whose `request.auth.uid == userId` and `incoming().ownerId == request.auth.uid`.
2. An `InterviewSession` document at `/interviews/{interviewId}` may only be created, read, listed, or deleted by the verified authenticated user whose `request.auth.uid == ownerId`.
3. Once created with `status == 'completed'`, an `InterviewSession` is immutable (`allow update: if false`).
4. All document IDs match `^[a-zA-Z0-9_\-]+$` and are at most 128 characters.
5. Every string field is strictly length-bounded, every array field is strictly size-bounded (`topics <= 30`, `transcript <= 150`), and every score is constrained to `0..100`.
6. Timestamps (`createdAt`, `updatedAt`) must strictly equal `request.time`.
7. No blanket reads (`allow read: if isSignedIn()`) exist on any collection; every `allow list` validates `resource.data.ownerId == request.auth.uid`.
8. Unverified email tokens (`email_verified != true`) are denied write access.

## 2. Adversarial "Dirty Dozen" Payloads
1. Unauthenticated read of `/interviews/{id}` -> DENIED.
2. Unverified email user creating `/users/{uid}` -> DENIED.
3. User A creating `/interviews/{id}` with `ownerId: UserB` -> DENIED.
4. User A listing `/interviews` without matching `ownerId == UserA` -> DENIED.
5. Shadow field injection (`isAdmin: true`) in `/users/{uid}` create -> DENIED (`hasOnly`).
6. Shadow field injection (`bonusScore: 999`) in `/interviews/{id}` create -> DENIED (`hasOnly`).
7. Modifying a completed `/interviews/{id}` report -> DENIED (`allow update: if false`).
8. Oversized ID (`a` * 200) at `/interviews/{badId}` -> DENIED (`isValidId`).
9. Invalid score (`overallScore: 150` or `overallScore: -5`) -> DENIED.
10. Unbounded transcript array (151 items) -> DENIED (`transcript.size() <= 150`).
11. Client-forged `createdAt` timestamp (not `request.time`) -> DENIED.
12. Non-owner reading User B's private `/users/{userB}` email -> DENIED.
