/** Building blocks shared by the inquiry and visit-request detail panels. */

"use client";

import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
  type SVGProps,
} from "react";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { ModalButton } from "@/components/ui/ModalButton";
import { AlertTriangleIcon, ChatIcon, CheckIcon, ClockIcon, MailIcon, RefreshIcon } from "@/components/icons";
import type { CuratorActionState } from "@/features/public-submissions/email-form";
import { formatTimestamp } from "@/features/public-submissions/format";
import {
  EMAIL_SUBJECT_MAX,
  NOTE_MAX,
  VISITOR_MESSAGE_MAX,
  delayReason,
  deliveryProgress,
  deliveryReason,
  deliveryStatus,
  emailThread,
  entryTypeLabel,
  isEmailEntry,
  isInboundReply,
  isOutboundEmail,
  readableHistoryMessage,
  type CommunicationEntry,
} from "@/features/public-submissions/history";
import { checkVisitorRepliesAction } from "@/features/mailbox-sync/actions";
import { isMailboxSyncActive, lastCheckFailed, type MailboxSyncStatus } from "@/features/mailbox-sync/types";
import { RequiredMark } from "@/components/ui/RequiredMark";

export type NoteState = CuratorActionState;
export type NoteAction = (previousState: NoteState, formData: FormData) => Promise<NoteState>;

export const panelClasses = "rounded-xl border border-black/10 bg-white p-5";
/** Management section below the table: the record and its history beside the actions. */
export const managementColumnsClasses = "grid grid-cols-1 items-start gap-4 @4xl:grid-cols-2";
export const managementColumnClasses = "min-w-0 space-y-4";
export const textareaClasses =
  "mt-1 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-forest-700 focus:outline-none focus:ring-1 focus:ring-forest-700";
export const primaryButtonClasses =
  "inline-flex w-full items-center justify-center gap-2 rounded-lg bg-forest-700 py-2.5 text-sm font-semibold text-white hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 disabled:opacity-60";
export const dangerButtonClasses =
  "inline-flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 disabled:opacity-60";
export const secondaryButtonClasses =
  "inline-flex w-full items-center justify-center gap-2 rounded-lg border border-forest-700 bg-forest-700 py-2.5 text-sm font-semibold text-white hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 disabled:opacity-60";

/**
 * Buttons for a record's action row; each opens a modal. Every button fills its grid cell at the
 * same height, so the row reads as one even block whatever the labels are.
 */
const actionButtonBase =
  "inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-center text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2 disabled:opacity-60";
export const actionButtonClasses = `${actionButtonBase} border border-forest-700 bg-forest-700 text-white hover:bg-forest-800`;
export const actionButtonSecondaryClasses = `${actionButtonBase} border border-forest-700 bg-forest-700 text-white hover:bg-forest-800`;

/** The action buttons at the bottom of a record's summary card, in an even two-column grid. */
export function ActionRow({ children }: { children: ReactNode }) {
  return (
    <div className="border-t border-black/5 pt-3">
      <p className="mb-2 text-xs font-medium text-zinc-500">Actions</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{children}</div>
    </div>
  );
}

export function PanelHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  description?: string;
}) {
  return (
    <div>
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
        <Icon className="h-4 w-4 text-forest-700" />
        {title}
      </h3>
      {description && <p className="mt-1 text-xs text-zinc-500">{description}</p>}
    </div>
  );
}

export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2 text-xs">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="min-w-0 break-words font-medium text-zinc-800">{children}</dd>
    </div>
  );
}

export function ActionError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
      <AlertTriangleIcon className="mt-px h-3.5 w-3.5 shrink-0" />
      {message}
    </p>
  );
}

/** Optional internal note recorded with a status change or approval. Never emailed. */
export function DecisionNote({
  defaultValue,
  label = "Internal note (optional)",
}: {
  defaultValue?: string;
  label?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-xs font-medium text-zinc-700">
        {label}
      </label>
      <textarea
        id={id}
        name="note"
        rows={2}
        maxLength={NOTE_MAX}
        defaultValue={defaultValue}
        placeholder="For curators only; recorded on the timeline"
        className={textareaClasses}
      />
    </div>
  );
}

/**
 * "Notify visitor by email" (on by default) plus an optional message the visitor will read.
 * Kept visually separate from the internal note so curators don't email private remarks.
 */
export function VisitorEmailFields({
  recipient,
  defaultNotify = true,
  defaultMessage,
  onNotifyChange,
}: {
  recipient: string;
  defaultNotify?: boolean;
  defaultMessage?: string;
  onNotifyChange?: (notify: boolean) => void;
}) {
  const [notify, setNotify] = useState(defaultNotify);
  const id = useId();

  return (
    <div className="space-y-2 rounded-lg border border-black/10 p-3">
      <label htmlFor={`${id}-notify`} className="flex cursor-pointer items-start gap-2 text-xs text-zinc-800">
        <input
          id={`${id}-notify`}
          type="checkbox"
          name="notifyVisitor"
          checked={notify}
          onChange={(event) => {
            setNotify(event.target.checked);
            onNotifyChange?.(event.target.checked);
          }}
          className="mt-0.5 accent-forest-700"
        />
        <span>
          <span className="font-semibold">Notify visitor by email</span>
          <span className="block break-all text-zinc-500">{recipient}</span>
        </span>
      </label>
      {notify && (
        <div>
          <label htmlFor={`${id}-message`} className="text-xs font-medium text-zinc-700">
            Message to visitor (optional)
          </label>
          <textarea
            id={`${id}-message`}
            name="visitorMessage"
            rows={3}
            maxLength={VISITOR_MESSAGE_MAX}
            defaultValue={defaultMessage}
            placeholder="Included in the email. The visitor will read this."
            className={textareaClasses}
          />
        </div>
      )}
    </div>
  );
}

export type StatusOption = {
  value: string;
  label: string;
  description: string;
  destructive?: boolean;
  /**
   * Shown in place of the note and Set button when this option is chosen, for a change made by
   * another flow (e.g. Turn into visit request opens the referral form). Never submitted as a status.
   */
  action?: ReactNode;
};

/**
 * Changes the workflow status to one of the transitions offered from the current status, picked
 * from a dropdown so inquiries and visit requests work the same way. Shown inside a modal, which
 * supplies the heading.
 */
export function StatusChangeForm({
  action,
  options,
  visitorEmail,
}: {
  action: NoteAction;
  options: StatusOption[];
  /** When set, the statuses it accepts email the visitor, and the form offers the email fields. */
  visitorEmail?: { recipient: string; sendsFor: (status: string) => boolean };
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [choice, setChoice] = useState(options[0]?.value ?? "");
  const [notify, setNotify] = useState(state.notifyVisitor ?? true);
  const selectId = useId();
  const selected = options.find((option) => option.value === choice) ?? options[0];

  if (!selected) return null;
  const emailing = visitorEmail?.sendsFor(selected.value) ?? false;

  return (
    <form action={formAction} className="space-y-3">
      <div>
        <label htmlFor={selectId} className="text-xs font-medium text-zinc-700">
          New status
        </label>
        <select
          id={selectId}
          // An option with its own action is not a status this form can set.
          name={selected.action ? undefined : "status"}
          value={selected.value}
          onChange={(event) => setChoice(event.target.value)}
          aria-describedby={`${selectId}-description`}
          className={`${textareaClasses} cursor-pointer`}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <p
          id={`${selectId}-description`}
          className={`mt-1.5 rounded-lg px-3 py-2 text-xs ${
            selected.destructive ? "bg-red-50 text-red-800" : "bg-sage-50 text-zinc-700"
          }`}
        >
          {selected.description}
        </p>
      </div>

      {selected.action ? (
        selected.action
      ) : (
        <StatusSubmit
          state={state}
          pending={pending}
          selected={selected}
          emailing={emailing}
          visitorEmail={visitorEmail}
          notify={notify}
          onNotifyChange={setNotify}
        />
      )}
    </form>
  );
}

function StatusSubmit({
  state,
  pending,
  selected,
  emailing,
  visitorEmail,
  notify,
  onNotifyChange,
}: {
  state: NoteState;
  pending: boolean;
  selected: StatusOption;
  emailing: boolean;
  visitorEmail?: { recipient: string; sendsFor: (status: string) => boolean };
  notify: boolean;
  onNotifyChange: (notify: boolean) => void;
}) {
  return (
    <>
      <DecisionNote defaultValue={state.note} />
      {emailing && visitorEmail && (
        <VisitorEmailFields
          recipient={visitorEmail.recipient}
          defaultNotify={notify}
          defaultMessage={state.visitorMessage}
          onNotifyChange={onNotifyChange}
        />
      )}
      <ActionError message={state.message} />

      <ConfirmButton
        label={`Set to ${selected.label}`}
        question={`Change the status to ${selected.label}?`}
        detail={[
          selected.description,
          selected.destructive ? "This is final and cannot be undone." : "",
          emailing && visitorEmail
            ? notify
              ? `${visitorEmail.recipient} will be emailed about this decision.`
              : "The visitor will not be emailed."
            : "",
        ]
          .filter(Boolean)
          .join(" ")}
        confirmLabel={`Yes, set to ${selected.label}`}
        tone={selected.destructive ? "danger" : "default"}
        pending={pending}
        pendingLabel="Updating status…"
        className={selected.destructive ? dangerButtonClasses : primaryButtonClasses}
      />
    </>
  );
}

/**
 * A curator-written email to the visitor (an inquiry reply or a visit-request message). Shown
 * inside a modal, which supplies the heading; sending asks for confirmation first.
 */
export function EmailVisitorForm({
  action,
  recipient,
  placeholder,
}: {
  action: NoteAction;
  recipient: string;
  placeholder: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const id = useId();

  return (
    <form action={formAction} className="space-y-3">
      <p className="text-xs text-zinc-600">
        To: <span className="break-all font-medium text-zinc-900">{recipient}</span>
      </p>
      <div>
        <label htmlFor={`${id}-subject`} className="text-xs font-medium text-zinc-700">
          Subject (optional)
        </label>
        <input
          id={`${id}-subject`}
          name="subject"
          type="text"
          maxLength={EMAIL_SUBJECT_MAX}
          defaultValue={state.subject}
          placeholder="Defaults to one with the reference number"
          className={textareaClasses}
        />
      </div>
      <div>
        <label htmlFor={`${id}-body`} className="text-xs font-medium text-zinc-700">
          Message
          <RequiredMark />
        </label>
        <textarea
          id={`${id}-body`}
          name="body"
          rows={5}
          required
          maxLength={VISITOR_MESSAGE_MAX}
          defaultValue={state.body}
          placeholder={placeholder}
          className={textareaClasses}
        />
      </div>
      <ActionError message={state.message} />
      <ConfirmButton
        label={
          <>
            <MailIcon className="h-4 w-4" />
            Send email
          </>
        }
        question={`Send this email to ${recipient}?`}
        detail="It is recorded in the history. Emails cannot be recalled."
        confirmLabel="Send email"
        pending={pending}
        pendingLabel="Sending email…"
        className={primaryButtonClasses}
      />
    </form>
  );
}

/**
 * Adds an internal curator note (e.g. what a visitor said by phone or in the museum's mailbox).
 * Shown inside a modal; saving asks for confirmation first.
 */
export function NoteForm({ action }: { action: NoteAction }) {
  const [state, formAction, pending] = useActionState(action, {});
  const id = useId();

  return (
    <form action={formAction} className="space-y-3">
      <label htmlFor={id} className="text-xs font-medium text-zinc-700">
        Internal note
        <RequiredMark />
      </label>
      <textarea
        id={id}
        name="note"
        rows={4}
        required
        maxLength={NOTE_MAX}
        defaultValue={state.note}
        placeholder="e.g. Visitor replied by email: the class size is now 25."
        className={textareaClasses}
      />
      <ActionError message={state.message} />
      <ConfirmButton
        label={
          <>
            <ChatIcon className="h-4 w-4" />
            Save note
          </>
        }
        question="Add this note?"
        detail="It is saved to the notes and history for curators only, and is never emailed to the visitor."
        confirmLabel="Add note"
        pending={pending}
        pendingLabel="Saving note…"
        className={primaryButtonClasses}
      />
    </form>
  );
}

function DeliveryBadge({ result }: { result: string | null }) {
  const status = deliveryStatus(result);
  if (status === "sent") {
    const progress = deliveryProgress(result);
    if (progress === "delayed") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[0.625rem] font-semibold text-amber-800">
          <ClockIcon className="h-3 w-3" />
          Delayed
        </span>
      );
    }
    // "Sent" only means the email service accepted it; "Delivered" is its later confirmation.
    return (
      <span
        title={progress === "delivered" ? "The visitor's mail server accepted this email." : "Accepted by the email service; delivery not confirmed yet."}
        className="inline-flex items-center gap-1 rounded-full bg-forest-100 px-2 py-0.5 text-[0.625rem] font-semibold text-forest-700"
      >
        <CheckIcon className="h-3 w-3" />
        {progress === "delivered" ? "Delivered" : "Sent"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[0.625rem] font-semibold text-red-700">
      <AlertTriangleIcon className="h-3 w-3" />
      {status === "not-sent" ? "Not sent" : "Email failed"}
    </span>
  );
}

/** Says plainly when a sent email is delayed or never reached the visitor. */
function DeliveryWarning({ result }: { result: string | null }) {
  const status = deliveryStatus(result);
  const reason = deliveryReason(result);
  return (
    <>
      {deliveryProgress(result) === "delayed" && (
        <p className="mt-1 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-900">
          The email service is still trying to deliver this
          {delayReason(result) ? ` (${delayReason(result)})` : ""}. If it stays delayed, contact the visitor another
          way.
        </p>
      )}
      {status !== "sent" && (
        <p className="mt-1 rounded-md bg-red-50 px-2 py-1 text-xs text-red-800">
          The visitor did not receive this{reason ? ` (${reason})` : ""}. Any status change was still saved;
          send a message to try again.
        </p>
      )}
    </>
  );
}

function EmailEntryBody({ entry }: { entry: CommunicationEntry }) {
  return (
    <div className="mt-0.5 space-y-1 text-xs text-zinc-700">
      <p className="break-words">
        To <span className="break-all">{entry.recipientEmail ?? "the visitor"}</span>
        {entry.subject && (
          <>
            {" "}· <span className="font-medium">{entry.subject}</span>
          </>
        )}
      </p>
      <DeliveryWarning result={entry.deliveryResult} />
      <details>
        <summary className="cursor-pointer text-[0.6875rem] font-medium text-forest-700 hover:underline">
          Show email
        </summary>
        <p className="mt-1 max-h-60 overflow-y-auto whitespace-pre-line break-words rounded-md bg-sage-50 px-2 py-1.5">
          {entry.message}
        </p>
      </details>
    </div>
  );
}

/** A visitor's emailed reply, imported from the museum mailbox. Shown in full: it is what they wrote. */
function ReplyEntryBody({ entry }: { entry: CommunicationEntry }) {
  return (
    <div className="mt-0.5 space-y-1 text-xs text-zinc-700">
      {entry.subject && <p className="break-words font-medium text-zinc-800">{entry.subject}</p>}
      <blockquote className="max-h-60 overflow-y-auto whitespace-pre-line break-words rounded-md border-l-2 border-violet-400 bg-violet-50 px-2 py-1.5 text-zinc-800">
        {entry.message}
      </blockquote>
    </div>
  );
}

/** Tint for an email card: violet for what the visitor wrote, amber for what the museum sent. */
function emailCardClasses(entry: CommunicationEntry) {
  return isInboundReply(entry) ? "bg-violet-50/70 ring-violet-200" : "bg-amber-50/60 ring-amber-200";
}

/** The visitor's own text sent with the form (an inquiry's message, a visit request's notes). */
export type VisitorMessage = { label: string; text: string; receivedAt: string };

/**
 * A message's full text. Long ones scroll inside a capped box, so it is a focusable, labelled region:
 * keyboard users can tab to it and scroll with the arrow keys.
 */
function MessageBody({ children }: { children: ReactNode }) {
  return <div className="mt-1.5 whitespace-pre-line break-words text-sm text-zinc-800">{children}</div>;
}

/** How many items the Messages panel lists, for the jump link. */
export function messageCount(visitorMessage: VisitorMessage | null, entries: CommunicationEntry[] | null) {
  return (visitorMessage ? 1 : 0) + (entries ? emailThread(entries).length : 0);
}

export const recordLinkClasses =
  "inline-flex items-center gap-1.5 rounded-lg border border-forest-700/40 bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-800 hover:bg-forest-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700";

/**
 * "Messages (N)", "Notes (N)" and "History" in the record card. Messages jumps to its panel; notes
 * and history open in a dialog instead of lengthening the page (curator feedback, 2026-11-29).
 * `children` adds more buttons of the same kind, e.g. a visit request's details.
 */
export function RecordLinks({
  recordId,
  messagesId,
  messageCount: messages,
  entries,
  currentAccountId,
  history,
  children,
}: {
  recordId: string;
  messagesId: string;
  messageCount: number;
  entries: CommunicationEntry[] | null;
  currentAccountId: string | null;
  history: Omit<Parameters<typeof HistoryTimeline>[0], "entries" | "currentAccountId">;
  children?: ReactNode;
}) {
  const notes = noteCount(entries);
  return (
    <div className="flex flex-wrap gap-2">
      <a href={`#${messagesId}`} className={recordLinkClasses}>
        <MailIcon className="h-3.5 w-3.5" />
        Messages ({messages})
      </a>
      <ModalButton
        key={`notes-${recordId}`}
        label={
          <>
            <ChatIcon className="h-3.5 w-3.5" />
            Notes ({notes})
          </>
        }
        title="Notes"
        description="Internal notes for curators, oldest first. They are never emailed to the visitor."
        className={recordLinkClasses}
      >
        <NotesList entries={entries} currentAccountId={currentAccountId} />
      </ModalButton>
      <ModalButton
        key={`history-${recordId}`}
        label={
          <>
            <ClockIcon className="h-3.5 w-3.5" />
            History
          </>
        }
        title="History"
        description="Status changes, emails and notes in order. Visitor replies appear once they are imported from the museum mailbox."
        className={recordLinkClasses}
        size="lg"
      >
        <HistoryTimeline {...history} entries={entries} currentAccountId={currentAccountId} />
      </ModalButton>
      {children}
    </div>
  );
}

/**
 * The visitor's message and every email to and from them, oldest first, shown in full. Curators
 * could not find these among notes and status changes in the history (curator UAT 2026-11-14), so
 * they get their own panel near the top. The history still lists them in order with the rest.
 */
export function MessageThread({
  id,
  visitorMessage,
  entries,
  currentAccountId,
}: {
  id: string;
  visitorMessage: VisitorMessage | null;
  entries: CommunicationEntry[] | null;
  currentAccountId: string | null;
}) {
  const emails = entries ? emailThread(entries) : [];
  const headingId = `${id}-heading`;
  const listRef = useRef<HTMLDivElement>(null);

  // Like a chat, the thread opens on the newest message and follows new ones as they arrive.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [emails.length]);

  // scroll-mt clears the sticky curator top bar (up to ~110px tall when it wraps) on a jump.
  return (
    <section id={id} aria-labelledby={headingId} className={`${panelClasses} scroll-mt-32 space-y-3`}>
      <div>
        <h3 id={headingId} className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
          <MailIcon className="h-4 w-4 text-forest-700" />
          Messages
        </h3>
        <p className="mt-1 text-xs text-zinc-500">
          What the visitor wrote and every email to and from them, oldest first, newest at the bottom. Notes and
          status changes open from Notes and History on the record.
        </p>
      </div>
      {/* The thread scrolls inside its own box, so a long conversation does not lengthen the page. */}
      <div
        ref={listRef}
        role="region"
        aria-label="Messages, oldest first"
        tabIndex={0}
        className="max-h-[min(32rem,60dvh)] overflow-y-auto overscroll-contain rounded-lg pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700"
      >
      <ol className="space-y-2.5">
        {visitorMessage && (
          <li className="rounded-lg bg-violet-50/70 px-3 py-2.5 ring-1 ring-violet-200">
            <p className="text-xs font-semibold text-violet-900">{visitorMessage.label}</p>
            <p className="text-[0.6875rem] text-zinc-500">
              From the visitor · {formatTimestamp(visitorMessage.receivedAt)}
            </p>
            <MessageBody>{visitorMessage.text}</MessageBody>
          </li>
        )}
        {emails.map((entry) => (
          <li key={entry.id} className={`rounded-lg px-3 py-2.5 ring-1 ${emailCardClasses(entry)}`}>
            <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-zinc-800">
              {entryTypeLabel(entry.type)}
              {isOutboundEmail(entry) && <DeliveryBadge result={entry.deliveryResult} />}
            </p>
            <p className="break-words text-[0.6875rem] text-zinc-500">
              {isInboundReply(entry)
                ? `From the visitor · received ${formatTimestamp(entry.sentAt ?? entry.createdAt)}`
                : `To ${entry.recipientEmail ?? "the visitor"} · ${entryAuthor(entry, currentAccountId)} · ${formatTimestamp(entry.createdAt)}`}
            </p>
            {entry.subject && <p className="mt-1 break-words text-xs font-medium text-zinc-800">{entry.subject}</p>}
            {isOutboundEmail(entry) && <DeliveryWarning result={entry.deliveryResult} />}
            <MessageBody>{entry.message}</MessageBody>
          </li>
        ))}
      </ol>
      </div>
      {entries === null && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Emails could not be loaded. Reload the page to try again.
        </p>
      )}
      {entries !== null && emails.length === 0 && (
        <p className="text-xs text-zinc-500">
          No emails yet. Emails you send appear here, and visitor replies once they are imported from the museum
          mailbox.
        </p>
      )}
    </section>
  );
}

function entryDotClasses(entry: CommunicationEntry) {
  if (isInboundReply(entry)) return "bg-violet-500";
  if (isOutboundEmail(entry)) return "bg-amber-500";
  return entry.type === "NOTE" || entry.type === "SYSTEM_NOTE" ? "bg-sky-500" : "bg-forest-600";
}

/** Who recorded a curator-side entry; BioSphere itself records receipts and reply pointers. */
function entryAuthor(entry: CommunicationEntry, currentAccountId: string | null) {
  if (entry.recordedBy === null) return isOutboundEmail(entry) ? "Sent automatically" : "BioSphere";
  return entry.recordedBy === currentAccountId ? "You" : "A curator";
}

function minutesLabel(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes === 1 ? "every minute" : `every ${minutes} minutes`;
}

/**
 * "Check for replies" plus when the museum mailbox was last read (backend spec 0002 AC-10). The
 * server also checks on its own interval; the button only asks for a check now.
 */
function ReplyCheck({ status }: { status: MailboxSyncStatus | null }) {
  const [state, formAction, pending] = useActionState(checkVisitorRepliesAction, {});
  const active = status ? isMailboxSyncActive(status) : true;

  let summary: ReactNode;
  if (!status) {
    summary = "Reply checking status is unavailable right now.";
  } else if (!active) {
    summary =
      "Visitor replies are not imported yet because the museum mailbox is not connected on the server. Replies stay in the museum's Gmail for now.";
  } else if (lastCheckFailed(status)) {
    summary = (
      <span className="text-amber-800">
        The last check{status.lastCheckedAt ? ` (${formatTimestamp(status.lastCheckedAt)})` : ""} failed, so recent
        replies may be missing.
      </span>
    );
  } else {
    summary = status.lastCheckedAt
      ? `Replies are checked ${minutesLabel(status.intervalSeconds)}. Last checked ${formatTimestamp(status.lastCheckedAt)}.`
      : `Replies are checked ${minutesLabel(status.intervalSeconds)}. Not checked yet.`;
  }

  return (
    <div className="rounded-lg bg-sage-50 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 text-[0.6875rem] text-zinc-600">{summary}</p>
        {active && (
          <form action={formAction}>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex items-center gap-1.5 rounded-md border border-forest-700/40 bg-white px-2.5 py-1 text-[0.6875rem] font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 disabled:opacity-60"
            >
              <RefreshIcon className={`h-3.5 w-3.5 ${pending ? "animate-spin motion-reduce:animate-none" : ""}`} />
              {pending ? "Checking…" : "Check for replies"}
            </button>
          </form>
        )}
      </div>
      <p
        aria-live="polite"
        className={`text-[0.6875rem] ${state.ok === false ? "mt-1 text-red-700" : state.message ? "mt-1 text-forest-800" : ""}`}
      >
        {pending ? "" : state.message}
      </p>
    </div>
  );
}

/** Internal curator notes only, oldest first. History lists them in order with everything else. */
export function NotesList({
  entries,
  currentAccountId,
}: {
  entries: CommunicationEntry[] | null;
  currentAccountId: string | null;
}) {
  if (entries === null) {
    return (
      <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
        Notes could not be loaded. Reload the page to try again.
      </p>
    );
  }
  const notes = internalNotes(entries);
  if (notes.length === 0) {
    return <p className="text-xs text-zinc-500">No notes yet. Record calls and other contact as a note.</p>;
  }
  return (
    <ul className="space-y-2">
      {notes.map((entry) => (
        <li key={entry.id} className="rounded-lg bg-sky-50/70 px-3 py-2 ring-1 ring-sky-200">
          <p className="whitespace-pre-line break-words text-xs text-zinc-800">{entry.message}</p>
          <p className="mt-1 text-[0.6875rem] text-zinc-500">
            {entryAuthor(entry, currentAccountId)} · {formatTimestamp(entry.createdAt)}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** How many internal notes a record has, for the Notes section's summary. */
export function noteCount(entries: CommunicationEntry[] | null) {
  return entries ? internalNotes(entries).length : 0;
}

/** Curator-written notes only; BioSphere's SYSTEM_NOTE pointers stay on the timeline. */
function internalNotes(entries: CommunicationEntry[]) {
  return entries.filter((entry) => entry.type === "NOTE");
}

/**
 * The record's timeline, oldest first, opened by the visitor's own submission. Shown inside the
 * History dialog, which supplies the heading.
 */
export function HistoryTimeline({
  submittedAt,
  referredFrom = null,
  entries,
  statusLabels,
  currentAccountId,
  mailboxStatus,
}: {
  submittedAt: string;
  /** Reference code of the inquiry a curator turned into this visit request, if any. */
  referredFrom?: string | null;
  entries: CommunicationEntry[] | null;
  statusLabels: Record<string, string>;
  currentAccountId: string | null;
  /** Museum mailbox reply import status; null when it could not be loaded. */
  mailboxStatus: MailboxSyncStatus | null;
}) {
  return (
    <div>
      <ReplyCheck status={mailboxStatus} />
      {entries === null && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          The history could not be loaded. Reload the page to try again.
        </p>
      )}
      <ol className="mt-3 space-y-3 border-l border-black/10 pl-4">
        <li className="relative">
          <span aria-hidden className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-zinc-400" />
          <p className="text-xs font-semibold text-zinc-800">
            {referredFrom
              ? `Created by a curator from inquiry ${referredFrom}`
              : "Submitted through the public website"}
          </p>
          <p className="text-[0.6875rem] text-zinc-500">{formatTimestamp(submittedAt)}</p>
        </li>
        {entries?.map((entry) => (
          <li
            key={entry.id}
            className={`relative ${isEmailEntry(entry) ? `rounded-lg px-2.5 py-2 ring-1 ${emailCardClasses(entry)}` : ""}`}
          >
            {/* Email cards are padded, so their dot moves to stay on the timeline line. */}
            <span
              aria-hidden
              className={`absolute ${isEmailEntry(entry) ? "-left-[21px] top-3" : "-left-[21px] top-1"} h-2.5 w-2.5 rounded-full border-2 border-white ${entryDotClasses(entry)}`}
            />
            <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-zinc-800">
              {isEmailEntry(entry) && <MailIcon aria-hidden className="h-3.5 w-3.5 text-zinc-600" />}
              {entryTypeLabel(entry.type)}
              {isOutboundEmail(entry) && <DeliveryBadge result={entry.deliveryResult} />}
            </p>
            {isInboundReply(entry) ? (
              <ReplyEntryBody entry={entry} />
            ) : isOutboundEmail(entry) ? (
              <EmailEntryBody entry={entry} />
            ) : (
              <p className="mt-0.5 whitespace-pre-line break-words text-xs text-zinc-700">
                {readableHistoryMessage(entry.message, statusLabels)}
              </p>
            )}
            <p className="mt-0.5 text-[0.6875rem] text-zinc-500">
              {isInboundReply(entry)
                ? `From the visitor · received ${formatTimestamp(entry.sentAt ?? entry.createdAt)}`
                : `${entryAuthor(entry, currentAccountId)} · ${formatTimestamp(entry.createdAt)}`}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
