import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { SafeLearningWorkspaceService } from '../node/safe-learning-workspace-service';

const temporaryRoots: string[] = [];

afterEach(async () => {
    await Promise.all(temporaryRoots.splice(0).map(path => rm(path, { recursive: true, force: true })));
});

describe('SafeLearningWorkspaceService', () => {
    it('creates starter files and a versioned lesson manifest', async () => {
        const root = await mkdtemp(join(tmpdir(), 'genai-academy-workspace-test-'));
        temporaryRoots.push(root);
        const service = new SafeLearningWorkspaceService(root);

        const result = await service.prepareWorkspace({
            lessonId: 'hello-agents',
            courseId: 'agent-foundations',
            title: 'Hello Agents',
            starterFiles: [
                { path: 'src/index.ts', content: 'console.log("hello");\n' },
                { path: 'README.md', content: '# Hello Agents\n' }
            ],
            openFile: 'src/index.ts'
        });

        assert.equal(result.createdFiles.length, 2);
        assert.match(result.workspaceUri, /^file:/);
        assert.equal(await readFile(join(result.workspacePath, 'src/index.ts'), 'utf8'), 'console.log("hello");\n');
        const manifest = JSON.parse(await readFile(join(result.workspacePath, '.genai-academy/lesson.json'), 'utf8'));
        assert.equal(manifest.schemaVersion, 1);
        assert.equal(manifest.lessonId, 'hello-agents');
    });

    it('preserves learner edits when the same lesson is prepared again', async () => {
        const root = await mkdtemp(join(tmpdir(), 'genai-academy-workspace-test-'));
        temporaryRoots.push(root);
        const service = new SafeLearningWorkspaceService(root);
        const payload = {
            lessonId: 'preserve-work',
            title: 'Preserve Work',
            starterFiles: [{ path: 'answer.py', content: 'starter = True\n' }]
        };

        const first = await service.prepareWorkspace(payload);
        await writeFile(join(first.workspacePath, 'answer.py'), 'learner_answer = 42\n');
        const second = await service.prepareWorkspace(payload);

        assert.deepEqual(second.preservedFiles, ['answer.py']);
        assert.equal(await readFile(join(second.workspacePath, 'answer.py'), 'utf8'), 'learner_answer = 42\n');
    });

    it('rejects symbolic-link traversal inside an existing workspace', async () => {
        const root = await mkdtemp(join(tmpdir(), 'genai-academy-workspace-test-'));
        const outside = await mkdtemp(join(tmpdir(), 'genai-academy-outside-test-'));
        temporaryRoots.push(root, outside);
        const workspace = join(root, 'symlink-test');
        const service = new SafeLearningWorkspaceService(root);
        await service.prepareWorkspace({ lessonId: 'symlink-test', title: 'Link Test', starterFiles: [] });
        await symlink(outside, join(workspace, 'linked'));

        await assert.rejects(() => service.prepareWorkspace({
            lessonId: 'symlink-test',
            title: 'Link Test',
            starterFiles: [{ path: 'linked/escape.txt', content: 'blocked' }]
        }), /unsafe directory path/);
    });
});
