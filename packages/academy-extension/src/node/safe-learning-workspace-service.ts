import { constants } from 'node:fs';
import { access, lstat, mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
    isLessonWorkspacePayload,
    LearningWorkspaceService,
    LessonWorkspacePayload,
    PreparedLearningWorkspace
} from '../common/learning-workspace-protocol';

const MANIFEST_DIRECTORY = '.genai-academy';
const MANIFEST_FILE = 'lesson.json';

export class SafeLearningWorkspaceService implements LearningWorkspaceService {
    constructor(private readonly workspaceRoot: string) {
        if (!isAbsolute(workspaceRoot)) {
            throw new Error('The learning workspace root must be an absolute path.');
        }
    }

    async prepareWorkspace(payload: LessonWorkspacePayload): Promise<PreparedLearningWorkspace> {
        if (!isLessonWorkspacePayload(payload)) {
            throw new Error('Lesson payload failed validation.');
        }

        await mkdir(this.workspaceRoot, { recursive: true, mode: 0o700 });
        const canonicalRoot = await realpath(this.workspaceRoot);
        const workspaceName = this.workspaceName(payload);
        const workspacePath = resolve(canonicalRoot, workspaceName);
        this.assertContained(canonicalRoot, workspacePath);

        await mkdir(workspacePath, { recursive: true, mode: 0o700 });
        await this.assertDirectoryTreeSafe(canonicalRoot, workspacePath);

        const createdFiles: string[] = [];
        const preservedFiles: string[] = [];

        for (const starterFile of payload.starterFiles) {
            const target = resolve(workspacePath, starterFile.path);
            this.assertContained(workspacePath, target);
            await this.createSafeParents(workspacePath, dirname(target));
            try {
                await writeFile(target, starterFile.content, {
                    encoding: 'utf8',
                    flag: 'wx',
                    mode: 0o600
                });
                createdFiles.push(starterFile.path);
            } catch (error) {
                if (isNodeError(error) && error.code === 'EEXIST') {
                    const stat = await lstat(target);
                    if (!stat.isFile() || stat.isSymbolicLink()) {
                        throw new Error(`Refusing unsafe existing path: ${starterFile.path}`);
                    }
                    preservedFiles.push(starterFile.path);
                    continue;
                }
                throw error;
            }
        }

        await this.writeManifest(workspacePath, payload);

        return {
            workspaceUri: pathToFileURL(workspacePath).toString(),
            workspacePath,
            createdFiles,
            preservedFiles,
            openFile: payload.openFile
        };
    }

    private workspaceName(payload: LessonWorkspacePayload): string {
        return payload.courseId ? `${payload.courseId}--${payload.lessonId}` : payload.lessonId;
    }

    private async createSafeParents(workspacePath: string, targetDirectory: string): Promise<void> {
        this.assertContained(workspacePath, targetDirectory);
        const rel = relative(workspacePath, targetDirectory);
        let current = workspacePath;
        for (const segment of rel.split(sep).filter(Boolean)) {
            current = join(current, segment);
            try {
                const stat = await lstat(current);
                if (!stat.isDirectory() || stat.isSymbolicLink()) {
                    throw new Error(`Refusing unsafe directory path: ${relative(workspacePath, current)}`);
                }
            } catch (error) {
                if (isNodeError(error) && error.code === 'ENOENT') {
                    await mkdir(current, { mode: 0o700 });
                    continue;
                }
                throw error;
            }
        }
    }

    private async assertDirectoryTreeSafe(root: string, target: string): Promise<void> {
        this.assertContained(root, target);
        const rel = relative(root, target);
        let current = root;
        for (const segment of rel.split(sep).filter(Boolean)) {
            current = join(current, segment);
            const stat = await lstat(current);
            if (!stat.isDirectory() || stat.isSymbolicLink()) {
                throw new Error(`Refusing workspace path containing a link: ${current}`);
            }
        }
        const canonicalTarget = await realpath(target);
        this.assertContained(root, canonicalTarget);
    }

    private assertContained(root: string, target: string): void {
        const rel = relative(root, target);
        if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
            throw new Error('Resolved path escapes the learning workspace root.');
        }
    }

    private async writeManifest(workspacePath: string, payload: LessonWorkspacePayload): Promise<void> {
        const manifestDirectory = join(workspacePath, MANIFEST_DIRECTORY);
        await this.createSafeParents(workspacePath, manifestDirectory);
        const manifestPath = join(manifestDirectory, MANIFEST_FILE);
        const existing = await this.readExistingManifest(manifestPath);
        if (existing && existing.lessonId !== payload.lessonId) {
            throw new Error('Existing workspace belongs to a different lesson.');
        }
        const manifest = {
            schemaVersion: 1,
            lessonId: payload.lessonId,
            courseId: payload.courseId,
            title: payload.title,
            openFile: payload.openFile,
            metadata: payload.metadata ?? {},
            preparedAt: new Date().toISOString()
        };
        await writeFile(manifestPath, `${JSON.stringify(manifest, undefined, 2)}\n`, {
            encoding: 'utf8',
            flag: 'w',
            mode: 0o600
        });
    }

    private async readExistingManifest(manifestPath: string): Promise<{ lessonId?: unknown } | undefined> {
        try {
            await access(manifestPath, constants.R_OK);
            const stat = await lstat(manifestPath);
            if (!stat.isFile() || stat.isSymbolicLink()) {
                throw new Error('Refusing unsafe lesson manifest.');
            }
            return JSON.parse(await readFile(manifestPath, 'utf8')) as { lessonId?: unknown };
        } catch (error) {
            if (isNodeError(error) && error.code === 'ENOENT') {
                return undefined;
            }
            throw error;
        }
    }
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
    return error instanceof Error && 'code' in error;
}

export function defaultLearningWorkspaceRoot(): string {
    const configured = process.env.GENAI_ACADEMY_WORKSPACES?.trim();
    return configured ? resolve(configured) : join(homedir(), 'GenAI Academy Workspaces');
}
