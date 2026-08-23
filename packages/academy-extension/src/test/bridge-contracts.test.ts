import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    ACADEMY_BRIDGE_VERSION,
    createDesktopMessage,
    isDesktopMessage,
    parseAcademyMessage
} from '../common/bridge-contracts';

describe('Academy Desktop Bridge v1.0 contracts', () => {
    it('accepts a valid exercise start request', () => {
        const message = parseAcademyMessage({
            version: ACADEMY_BRIDGE_VERSION,
            id: 'academy:request:1',
            type: 'academy.exercise.start',
            payload: {
                lesson: {
                    lessonId: 'intro-to-rag',
                    courseId: 'rag-foundations',
                    title: 'Build your first retriever',
                    starterFiles: [{ path: 'src/main.py', content: 'print("ready")\n' }],
                    openFile: 'src/main.py'
                }
            }
        });

        assert.equal(message?.type, 'academy.exercise.start');
        assert.equal(message?.payload.lesson.lessonId, 'intro-to-rag');
    });

    it('rejects unknown versions, unsafe paths, and desktop-only message types', () => {
        const base = {
            version: ACADEMY_BRIDGE_VERSION,
            id: 'academy:request:2',
            type: 'academy.exercise.start',
            payload: {
                lesson: {
                    lessonId: 'lesson-2',
                    title: 'Unsafe lesson',
                    starterFiles: [{ path: '../escape.txt', content: 'nope' }]
                }
            }
        };

        assert.equal(parseAcademyMessage({ ...base, version: '2.0' }), undefined);
        assert.equal(parseAcademyMessage(base), undefined);
        assert.equal(parseAcademyMessage({
            version: ACADEMY_BRIDGE_VERSION,
            id: 'academy:request:3',
            type: 'ide.workspace.open',
            payload: { lessonId: 'lesson-2', workspaceUri: 'file:///tmp/example' }
        }), undefined);
    });

    it('creates a valid desktop workspace event', () => {
        const message = createDesktopMessage('ide.workspace.open', {
            lessonId: 'lesson-3',
            workspaceUri: 'file:///safe/workspace'
        });
        assert.equal(message.version, ACADEMY_BRIDGE_VERSION);
        assert.equal(isDesktopMessage(message), true);
    });
});
