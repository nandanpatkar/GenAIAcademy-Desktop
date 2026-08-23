import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { CommandService } from '@theia/core/lib/common/command';
import { MessageService } from '@theia/core/lib/common/message-service';
import URI from '@theia/core/lib/common/uri';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import React from '@theia/core/shared/react';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import {
    AcademyBridgePolicy,
    BridgeErrorMessage,
    createDesktopMessage,
    IdeFileOpenMessage,
    IdeWorkspaceOpenMessage,
    LearningWorkspaceService,
    parseAcademyMessage
} from '../common';
import { AcademyCommands } from './academy-commands';
import { AcademyPreferences, DEFAULT_ACADEMY_URL } from './academy-preferences';

@injectable()
export class AcademyWidget extends ReactWidget {
    static readonly ID = 'genai-academy-view';
    static readonly LABEL = 'Academy';

    @inject(AcademyPreferences)
    protected readonly preferences!: AcademyPreferences;

    @inject(LearningWorkspaceService)
    protected readonly learningWorkspaces!: LearningWorkspaceService;

    @inject(WorkspaceService)
    protected readonly workspaceService!: WorkspaceService;

    @inject(MessageService)
    protected readonly messages!: MessageService;

    @inject(CommandService)
    protected readonly commands!: CommandService;

    private academyFrame: HTMLIFrameElement | undefined;
    private academyUrl = DEFAULT_ACADEMY_URL;
    private academyOrigin = new URL(DEFAULT_ACADEMY_URL).origin;
    private bridgePolicy = new AcademyBridgePolicy();
    private readonly handledMessageIds = new Set<string>();

    @postConstruct()
    protected init(): void {
        this.id = AcademyWidget.ID;
        this.title.label = AcademyWidget.LABEL;
        this.title.caption = 'Learn in GenAI Academy';
        this.title.iconClass = 'genai-academy-activity-icon';
        this.title.closable = true;
        this.node.tabIndex = 0;

        this.configureBoundary();
        const listener = (event: MessageEvent<unknown>) => void this.handleWindowMessage(event);
        window.addEventListener('message', listener);
        this.toDispose.push({ dispose: () => window.removeEventListener('message', listener) });
        this.update();
    }

    protected override render(): React.ReactNode {
        const embed = this.preferences['academy.embed'];
        return <div className='genai-academy-view'>
            <header className='genai-academy-header'>
                <div className='genai-academy-brand'>
                    <span className='genai-academy-mark' aria-hidden='true'>A</span>
                    <span>
                        <strong>GenAI Academy</strong>
                        <small>LEARN · BUILD · SHIP</small>
                    </span>
                </div>
                <button className='theia-button secondary genai-academy-external'
                    type='button'
                    onClick={() => this.openExternal()}>
                    Open in browser
                </button>
            </header>
            <div className='genai-academy-boundary-note'>
                <span className='codicon codicon-shield' aria-hidden='true'></span>
                Sandboxed web content · desktop actions require validation and confirmation
            </div>
            {embed ? this.renderFrame() : this.renderExternalOnly()}
        </div>;
    }

    private renderFrame(): React.ReactNode {
        return <iframe
            className='genai-academy-frame'
            ref={element => { this.academyFrame = element ?? undefined; }}
            src={this.academyUrl}
            title='GenAI Academy'
            sandbox='allow-forms allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts'
            referrerPolicy='strict-origin-when-cross-origin'
            allow='clipboard-read; clipboard-write; fullscreen'
        />;
    }

    private renderExternalOnly(): React.ReactNode {
        return <section className='genai-academy-external-only'>
            <span className='codicon codicon-link-external' aria-hidden='true'></span>
            <h3>Academy opens in your browser</h3>
            <p>The embedded view is disabled in Settings. The desktop bridge remains unavailable until embedding is enabled.</p>
            <button className='theia-button' type='button' onClick={() => this.openExternal()}>Open GenAI Academy</button>
        </section>;
    }

    private configureBoundary(): void {
        const candidate = safeAcademyUrl(this.preferences['academy.url']);
        this.academyUrl = candidate ?? DEFAULT_ACADEMY_URL;
        this.academyOrigin = new URL(this.academyUrl).origin;
        this.bridgePolicy = new AcademyBridgePolicy(this.preferences['academy.allowedOrigins']);
    }

    private async handleWindowMessage(event: MessageEvent<unknown>): Promise<void> {
        if (!this.academyFrame || event.source !== this.academyFrame.contentWindow) {
            return;
        }
        const message = parseAcademyMessage(event.data);
        if (!message) {
            this.postError('invalid_message', 'Message does not match Academy Desktop Bridge v1.0.');
            return;
        }
        if (this.handledMessageIds.has(message.id)) {
            return;
        }

        const authorization = this.bridgePolicy.authorizeIncoming(event.origin, message);
        if (!authorization.allowed) {
            this.postError('permission_denied', authorization.reason ?? 'Bridge request was denied.', message.id);
            return;
        }

        this.rememberMessageId(message.id);
        if (message.type === 'academy.exercise.start') {
            await this.startExercise(message.id, message.payload.lesson);
        } else {
            await this.commands.executeCommand(AcademyCommands.OPEN_ATLAS.id, message.payload);
            this.postToAcademy(createDesktopMessage('atlas.chat.opened', { accepted: true }));
        }
    }

    private async startExercise(
        requestId: string,
        lesson: Parameters<LearningWorkspaceService['prepareWorkspace']>[0]
    ): Promise<void> {
        const choice = await this.messages.info(
            `Create a local workspace for “${lesson.title}”? Existing files will be preserved.`,
            'Create workspace',
            'Cancel'
        );
        if (choice !== 'Create workspace') {
            this.postError('user_cancelled', 'The learner cancelled workspace creation.', requestId);
            return;
        }

        try {
            const prepared = await this.learningWorkspaces.prepareWorkspace(lesson);
            this.postToAcademy(createDesktopMessage<IdeWorkspaceOpenMessage>('ide.workspace.open', {
                lessonId: lesson.lessonId,
                workspaceUri: prepared.workspaceUri
            }));
            if (prepared.openFile) {
                this.postToAcademy(createDesktopMessage<IdeFileOpenMessage>('ide.file.open', {
                    lessonId: lesson.lessonId,
                    path: prepared.openFile
                }));
            }
            await this.workspaceService.open(new URI(prepared.workspaceUri));
        } catch (error) {
            const detail = error instanceof Error ? error.message : 'Unknown workspace error.';
            this.postError('operation_failed', detail, requestId);
            await this.messages.error(`Could not prepare the learning workspace: ${detail}`);
        }
    }

    private postError(code: BridgeErrorMessage['payload']['code'], message: string, requestId?: string): void {
        this.postToAcademy(createDesktopMessage<BridgeErrorMessage>('bridge.error', { requestId, code, message }));
    }

    private postToAcademy(message: unknown): void {
        if (!this.academyFrame?.contentWindow || !this.bridgePolicy.isAllowedOrigin(this.academyOrigin)) {
            return;
        }
        this.academyFrame.contentWindow.postMessage(message, this.academyOrigin);
    }

    private rememberMessageId(id: string): void {
        this.handledMessageIds.add(id);
        if (this.handledMessageIds.size > 1_000) {
            const oldest = this.handledMessageIds.values().next().value;
            if (oldest) {
                this.handledMessageIds.delete(oldest);
            }
        }
    }

    private openExternal(): void {
        window.open(this.academyUrl, '_blank', 'noopener,noreferrer');
    }
}

function safeAcademyUrl(value: string): string | undefined {
    try {
        const url = new URL(value);
        const local = url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
        return url.protocol === 'https:' || local ? url.toString() : undefined;
    } catch {
        return undefined;
    }
}
