import { ConnectionHandler, JsonRpcConnectionHandler } from '@theia/core/lib/common/messaging';
import { ContainerModule } from '@theia/core/shared/inversify';
import {
    LEARNING_WORKSPACE_PATH,
    LearningWorkspaceService
} from '../common/learning-workspace-protocol';
import { LearningWorkspaceServiceImpl } from './learning-workspace-service-impl';

export default new ContainerModule(bind => {
    bind(LearningWorkspaceServiceImpl).toSelf().inSingletonScope();
    bind(LearningWorkspaceService).toService(LearningWorkspaceServiceImpl);
    bind(ConnectionHandler).toDynamicValue(context =>
        new JsonRpcConnectionHandler(
            LEARNING_WORKSPACE_PATH,
            () => context.container.get<LearningWorkspaceService>(LearningWorkspaceService)
        )
    ).inSingletonScope();
});
