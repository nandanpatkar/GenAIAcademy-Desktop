import { Command } from '@theia/core/lib/common/command';

export namespace AcademyCommands {
    export const OPEN: Command = {
        id: 'genai-academy.open',
        label: 'GenAI Academy: Open Academy'
    };

    export const OPEN_EXTERNAL: Command = {
        id: 'genai-academy.open-external',
        label: 'GenAI Academy: Open in Browser'
    };

    export const OPEN_ATLAS: Command = {
        id: 'genai-academy.atlas.open',
        label: 'GenAI Academy: Open Atlas'
    };
}
