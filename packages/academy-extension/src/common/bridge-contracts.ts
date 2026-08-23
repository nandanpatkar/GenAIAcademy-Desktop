import { isLessonWorkspacePayload, isSafeRelativePath, LessonWorkspacePayload } from './learning-workspace-protocol';

export const ACADEMY_BRIDGE_VERSION = '1.0' as const;

export type AcademyBridgeVersion = typeof ACADEMY_BRIDGE_VERSION;

export interface BridgeEnvelope<TType extends string, TPayload> {
    version: AcademyBridgeVersion;
    id: string;
    type: TType;
    payload: TPayload;
}

export type AcademyExerciseStartMessage = BridgeEnvelope<'academy.exercise.start', {
    lesson: LessonWorkspacePayload;
}>;

export type AtlasChatOpenRequest = BridgeEnvelope<'atlas.chat.open', {
    prompt?: string;
    lessonId?: string;
}>;

export type AcademyToDesktopMessage = AcademyExerciseStartMessage | AtlasChatOpenRequest;

export type IdeWorkspaceOpenMessage = BridgeEnvelope<'ide.workspace.open', {
    lessonId: string;
    workspaceUri: string;
}>;

export type IdeFileOpenMessage = BridgeEnvelope<'ide.file.open', {
    lessonId: string;
    path: string;
}>;

export type AtlasChatOpenedMessage = BridgeEnvelope<'atlas.chat.opened', {
    accepted: boolean;
}>;

export type BridgeErrorMessage = BridgeEnvelope<'bridge.error', {
    requestId?: string;
    code: 'invalid_message' | 'permission_denied' | 'user_cancelled' | 'operation_failed';
    message: string;
}>;

export type DesktopToAcademyMessage =
    | IdeWorkspaceOpenMessage
    | IdeFileOpenMessage
    | AtlasChatOpenedMessage
    | BridgeErrorMessage;

const INBOUND_TYPES = new Set<AcademyToDesktopMessage['type']>([
    'academy.exercise.start',
    'atlas.chat.open'
]);

export function parseAcademyMessage(value: unknown): AcademyToDesktopMessage | undefined {
    if (!isBridgeEnvelope(value) || !INBOUND_TYPES.has(value.type as AcademyToDesktopMessage['type'])) {
        return undefined;
    }

    if (value.type === 'academy.exercise.start') {
        if (!isRecord(value.payload) || !isLessonWorkspacePayload(value.payload.lesson)) {
            return undefined;
        }
        return value as unknown as AcademyExerciseStartMessage;
    }

    if (!isRecord(value.payload)) {
        return undefined;
    }
    const { prompt, lessonId } = value.payload;
    if (prompt !== undefined && (typeof prompt !== 'string' || prompt.length > 8_000)) {
        return undefined;
    }
    if (lessonId !== undefined && (typeof lessonId !== 'string' || lessonId.length > 128)) {
        return undefined;
    }
    return value as unknown as AtlasChatOpenRequest;
}

export function createDesktopMessage<T extends DesktopToAcademyMessage>(
    type: T['type'],
    payload: T['payload'],
    id: string = createBridgeId()
): T {
    return { version: ACADEMY_BRIDGE_VERSION, id, type, payload } as T;
}

export function isDesktopMessage(value: unknown): value is DesktopToAcademyMessage {
    if (!isBridgeEnvelope(value) || !isRecord(value.payload)) {
        return false;
    }
    switch (value.type) {
        case 'ide.workspace.open':
            return typeof value.payload.lessonId === 'string'
                && typeof value.payload.workspaceUri === 'string'
                && value.payload.workspaceUri.startsWith('file:');
        case 'ide.file.open':
            return typeof value.payload.lessonId === 'string' && isSafeRelativePath(value.payload.path);
        case 'atlas.chat.opened':
            return typeof value.payload.accepted === 'boolean';
        case 'bridge.error':
            return typeof value.payload.code === 'string' && typeof value.payload.message === 'string';
        default:
            return false;
    }
}

function isBridgeEnvelope(value: unknown): value is BridgeEnvelope<string, Record<string, unknown>> {
    return isRecord(value)
        && value.version === ACADEMY_BRIDGE_VERSION
        && typeof value.id === 'string'
        && /^[a-zA-Z0-9._:-]{1,160}$/.test(value.id)
        && typeof value.type === 'string'
        && isRecord(value.payload);
}

function createBridgeId(): string {
    const random = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
    return `desktop:${Date.now()}:${random}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
