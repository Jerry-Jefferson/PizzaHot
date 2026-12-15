---
name: domain-event
description: Publish or consume a fire-and-forget domain event in the PizzaHot backend over the RabbitMQ topic exchange `pizzahot.events` — EVENTS constant and payload type in libs/contracts, emitting through EVENTS_CLIENT after a successful write, @EventPattern consumers with the ack() helper, idempotent handlers, and EVENTS.criticalError alerts. Use when one service must react to something another service did (cache/snapshot sync, cleanup, notifications, analytics). For request/response calls, see `rpc-endpoint`.
---

# Domain Event Skill

Adds an event contract, its emitter and idempotent consumers, with tests. Events are past-tense facts broadcast to every interested service; the emitter never waits for, or knows about, the consumers. Paths are relative to `backend/src`.

| Need | Use |
|---|---|
| Caller needs an answer or must fail if the other side fails | RPC (`rpc-endpoint`) |
| Other services react later; the caller's operation is already done | **Event** |

## Workflow

Read `backend/CLAUDE.md` (Architecture → events, contracts) first, then work through steps 1–4.

### 1. Define the contract

- Name: `EVENTS.<entity><PastVerb>: "<entity>.<past_verb>"` in `libs/contracts/patterns.constant.ts` (`orderStatusChanged: "order.status_changed"`).
- Payload: `export interface <Name>Event` in `libs/contracts/events.types.ts`, re-exported from `libs/contracts/index.ts`. JSON-safe: ISO strings for dates, `number` (not decimal strings), ids instead of entities, and only what consumers need.
- An event that makes `notification-service` email a user carries the user's `locale` (`Locale` from `libs/contracts`), read from the user record before any delete. The template picks its text with `emailMessages(locale)`, which falls back to English.
- Changing an existing payload breaks every consumer: grep `EVENTS.<name>` and update them in the same change. Prefer adding optional fields.

### 2. Emit

```ts
const event: UserRegisteredEvent = { userId: user.id, email: user.email, name: user.name, verificationToken };
try {
  this.events.emit(EVENTS.userRegistered, event);
} catch (error) {
  this.logger.error(`Failed to publish ${EVENTS.userRegistered}: ${String(error)}`);
}
```

- Inject `@Inject(EVENTS_CLIENT) private readonly events: ClientProxy`; the module's `MessagingModule.register([...])` always includes `EVENTS_CLIENT`.
- Emit only **after** the write succeeded, never on a failure path (use a separate failure event such as `EVENTS.orderFailed`).
- Wrap the emit in `try/catch` + `logger.error` so a broken broker never fails the main operation. Type the payload with its `*Event` interface, not an inline literal.
- Unrecoverable anomalies (missing file, broken invariant) emit `EVENTS.criticalError` with a `CriticalErrorEvent` (`message`, `errorType`, `timestamp`); `notification-service` emails it to admins.

### 3. Consume

```ts
@EventPattern(EVENTS.pizzaDeleted)
async onPizzaDeleted(@Payload() event: PizzaDeletedEvent, @Ctx() context: RmqContext): Promise<void> {
  await ack(context, this.logger, EVENTS.pizzaDeleted, async () => {
    await this.snapshots.remove(event.pizzaId);
  });
}
```

- Put the handler in the service's existing messages controller, named `on<EventName>`, returning `Promise<void>`.
- **Always** go through `ack()` from `libs/messaging/ack.ts`: it acks on success and `nack(msg, false, false)` on a throw. `RpcAckInterceptor` only acks RPC requests (messages with `replyTo`), never events.
- With `wildcards: true`, Nest binds the service's queue to the exchange for each `@EventPattern`. Don't add bindings by hand.
- A nacked event is **not** redelivered and there is no dead-letter exchange, so it is lost apart from the error log. Throw only on real failures; skip work that doesn't apply (`if (event.promocodeId) { ... }`).
- No RPC back to the emitter for data the event should have carried — add the field to the payload instead.
- **Idempotent:** RabbitMQ is at-least-once, so the same event may arrive twice. Use `upsert`, delete-if-exists or status guards — never a blind insert or increment:

| Bad (a redelivery duplicates the row) | Good |
|---|---|
| `await this.userFacts.insert(fact);` | `await this.userFacts.upsert(fact, ["userId"]);` |

### 4. Test

- Emitter (`unit-testing`): `events.emit` is called with `EVENTS.x` and `expect.objectContaining(payload)` after success, and **not** called when the operation throws; a throwing `emit` doesn't fail the operation.
- Consumer (`unit-testing`): use a fake `RmqContext` (`getChannelRef` → `{ ack, nack }`, `getMessage` → `{}`). Assert `ack` on success, `nack({}, false, false)` when the repository rejects, and that a repeated event leaves the same state.

**Done when:** the constant and payload type are in `libs/contracts`, every emitter and consumer compiles against them, and `npx tsc --noEmit` and the full `npm test` pass in `backend/`.
