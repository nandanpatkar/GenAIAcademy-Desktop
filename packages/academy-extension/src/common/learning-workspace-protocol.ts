export const LEARNING_WORKSPACE_PATH = '/services/genai-academy/learning-workspace';
export const LearningWorkspaceService = Symbol('LearningWorkspaceService');

export const LESSON_PAYLOAD_LIMITS = {
    maxFiles: 100,
    maxFileBytes: 512 * 1024,
    maxTotalBytes: 5 * 1024 * 1024
} as const;

export interface LessonFile {
    path: string;
    content: string;
    encoding?: 'utf8';
}

export interface LessonWorkspacePayload {
    lessonId: string;
    title: string;
    courseId?: string;
    starterFiles: LessonFile[];
    openFile?: string;
    metadata?: Record<string, string | number | boolean | null>;
}

export interface PreparedLearningWorkspace {
    workspaceUri: string;
    workspacePath: string;
    createdFiles: string[];
    preservedFiles: string[];
    openFile?: string;
}

export interface LearningWorkspaceService {
    prepareWorkspace(payload: LessonWorkspacePayload): Promise<PreparedLearningWorkspace>;
}

export function isLessonWorkspacePayload(value: unknown): value is LessonWorkspacePayload {
    if (!isRecord(value)) {
        return false;
    }
    if (!isSafeIdentifier(value.lessonId) || !isNonEmptyString(value.title)) {
        return false;
    }
    if (value.courseId !== undefined && !isSafeIdentifier(value.courseId)) {
        return false;
    }
    if (!Array.isArray(value.starterFiles) || value.starterFiles.length > LESSON_PAYLOAD_LIMITS.maxFiles) {
        return false;
    }

    let totalBytes = 0;
    for (const file of value.starterFiles) {
        if (!isRecord(file) || !isSafeRelativePath(file.path) || typeof file.content !== 'string') {
            return false;
        }
        if (file.encoding !== undefined && file.encoding !== 'utf8') {
            return false;
        }
        const bytes = utf8ByteLength(file.content);
        if (bytes > LESSON_PAYLOAD_LIMITS.maxFileBytes) {
            return false;
        }
        totalBytes += bytes;
    }

    if (totalBytes > LESSON_PAYLOAD_LIMITS.maxTotalBytes) {
        return false;
    }
    if (value.openFile !== undefined && !isSafeRelativePath(value.openFile)) {
        return false;
    }
    return value.metadata === undefined || isSafeMetadata(value.metadata);
}

export function isSafeRelativePath(value: unknown): value is string {
    if (!isNonEmptyString(value) || value.includes('\\') || value.includes('\0') || value.startsWith('/')) {
        return false;
    }
    const segments = value.split('/');
    return segments.every(segment => segment !== '' && segment !== '.' && segment !== '..');
}

export function isSafeIdentifier(value: unknown): value is string {
    return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(value);
}

function isSafeMetadata(value: unknown): value is Record<string, string | number | boolean | null> {
    if (!isRecord(value) || Object.keys(value).length > 50) {
        return false;
    }
    return Object.entries(value).every(([key, item]) =>
        key.length <= 100
        && (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean' || item === null)
        && (typeof item !== 'string' || item.length <= 2_000)
    );
}

function utf8ByteLength(value: string): number {
    if (typeof TextEncoder !== 'undefined') {
        return new TextEncoder().encode(value).byteLength;
    }
    return unescape(encodeURIComponent(value)).length;
}

function isNonEmptyString(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0 && value.length <= 500;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
