import { bindViewContribution, FrontendApplicationContribution, WidgetFactory } from '@theia/core/lib/browser';
import { WebSocketConnectionProvider } from '@theia/core/lib/browser/messaging/ws-connection-provider';
import { CommandContribution } from '@theia/core/lib/common/command';
import { ContainerModule } from '@theia/core/shared/inversify';
import {
    AcademyAuthService,
    LEARNING_WORKSPACE_PATH,
    LearningWorkspaceService,
    SupabaseReadyAcademyAuthService
} from '../common';
import { AcademyViewContribution } from './academy-view-contribution';
import { AcademyWidget } from './academy-widget';
import { bindAcademyPreferences, DEFAULT_ACADEMY_URL } from './academy-preferences';
import '../../src/browser/style/academy.css';

export default new ContainerModule(bind => {
    bindAcademyPreferences(bind);

    bind(AcademyWidget).toSelf();
    bind(WidgetFactory).toDynamicValue(context => ({
        id: AcademyWidget.ID,
        createWidget: () => context.container.get(AcademyWidget)
    })).inSingletonScope();

    bindViewContribution(bind, AcademyViewContribution);
    bind(FrontendApplicationContribution).toService(AcademyViewContribution);
    bind(CommandContribution).toService(AcademyViewContribution);

    bind(LearningWorkspaceService).toDynamicValue(context => {
        const connection = context.container.get(WebSocketConnectionProvider);
        return connection.createProxy<LearningWorkspaceService>(LEARNING_WORKSPACE_PATH);
    }).inSingletonScope();

    bind(AcademyAuthService).toConstantValue(
        new SupabaseReadyAcademyAuthService(`${DEFAULT_ACADEMY_URL}/login`)
    );
});
