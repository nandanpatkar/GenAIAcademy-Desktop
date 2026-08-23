import { injectable } from '@theia/core/shared/inversify';
import { defaultLearningWorkspaceRoot, SafeLearningWorkspaceService } from './safe-learning-workspace-service';

@injectable()
export class LearningWorkspaceServiceImpl extends SafeLearningWorkspaceService {
    constructor() {
        super(defaultLearningWorkspaceRoot());
    }
}
