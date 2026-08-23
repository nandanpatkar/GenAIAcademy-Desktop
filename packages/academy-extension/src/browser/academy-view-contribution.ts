import {
    AbstractViewContribution,
    FrontendApplication,
    FrontendApplicationContribution
} from '@theia/core/lib/browser';
import { CommandRegistry } from '@theia/core/lib/common/command';
import { MessageService } from '@theia/core/lib/common/message-service';
import { inject, injectable } from '@theia/core/shared/inversify';
import { AcademyCommands } from './academy-commands';
import { AcademyPreferences } from './academy-preferences';
import { AcademyWidget } from './academy-widget';

@injectable()
export class AcademyViewContribution extends AbstractViewContribution<AcademyWidget> implements FrontendApplicationContribution {
    @inject(AcademyPreferences)
    protected readonly preferences!: AcademyPreferences;

    @inject(MessageService)
    protected readonly messages!: MessageService;

    constructor() {
        super({
            widgetId: AcademyWidget.ID,
            widgetName: AcademyWidget.LABEL,
            defaultWidgetOptions: { area: 'left', rank: 50 },
            toggleCommandId: AcademyCommands.OPEN.id
        });
    }

    override registerCommands(commands: CommandRegistry): void {
        super.registerCommands(commands);
        commands.registerCommand(AcademyCommands.OPEN_EXTERNAL, {
            execute: () => this.openExternal(this.preferences['academy.url'])
        });
        commands.registerCommand(AcademyCommands.OPEN_ATLAS, {
            execute: async () => {
                await this.messages.info('Atlas IDE chat is wired as a bridge capability; the native chat panel is the next milestone.');
            }
        });
    }

    async onStart(_app: FrontendApplication): Promise<void> {
        await this.openView({ activate: false, reveal: true });
    }

    private openExternal(rawUrl: string): void {
        const url = safeHttpsUrl(rawUrl);
        if (!url) {
            void this.messages.error('Academy URL must use HTTPS (or localhost for development).');
            return;
        }
        window.open(url, '_blank', 'noopener,noreferrer');
    }
}

function safeHttpsUrl(value: string): string | undefined {
    try {
        const url = new URL(value);
        const local = url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
        return url.protocol === 'https:' || local ? url.toString() : undefined;
    } catch {
        return undefined;
    }
}
