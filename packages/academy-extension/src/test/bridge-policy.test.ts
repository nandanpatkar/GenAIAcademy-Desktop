import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AcademyBridgePolicy, normalizeAllowedOrigins } from '../common/bridge-policy';
import { AcademyExerciseStartMessage } from '../common/bridge-contracts';

const request: AcademyExerciseStartMessage = {
    version: '1.0',
    id: 'academy:request:policy',
    type: 'academy.exercise.start',
    payload: {
        lesson: {
            lessonId: 'policy-test',
            title: 'Policy Test',
            starterFiles: []
        }
    }
};

describe('Academy bridge origin policy', () => {
    it('matches exact origins and rejects lookalike subdomains', () => {
        const policy = new AcademyBridgePolicy(['https://academy.genai.works']);
        assert.equal(policy.authorizeIncoming('https://academy.genai.works', request).allowed, true);
        assert.equal(policy.authorizeIncoming('https://academy.genai.works.attacker.example', request).allowed, false);
        assert.equal(policy.authorizeIncoming('http://academy.genai.works', request).allowed, false);
    });

    it('keeps HTTPS and local-development origins only', () => {
        assert.deepEqual(normalizeAllowedOrigins([
            'https://academy.genai.works',
            'http://localhost:5173',
            'http://example.com',
            'file:///tmp/academy.html',
            'not a url',
            'https://academy.genai.works/login'
        ]), [
            'https://academy.genai.works',
            'http://localhost:5173'
        ]);
    });
});
