import {
    createPreferenceProxy,
    PreferenceContribution,
    PreferenceProxy,
    PreferenceSchema,
    PreferenceService
} from '@theia/core/lib/common/preferences';
import { interfaces } from '@theia/core/shared/inversify';

export const DEFAULT_ACADEMY_URL = 'https://academy.genai.works';

export const AcademyPreferenceSchema: PreferenceSchema = {
    properties: {
        'academy.url': {
            type: 'string',
            default: DEFAULT_ACADEMY_URL,
            description: 'URL loaded by the isolated Academy view.'
        },
        'academy.allowedOrigins': {
            type: 'array',
            items: { type: 'string' },
            default: [DEFAULT_ACADEMY_URL],
            description: 'Exact HTTPS origins allowed to use the Academy Desktop Bridge.'
        },
        'academy.embed': {
            type: 'boolean',
            default: true,
            description: 'Embed Academy in its sandboxed view. Disable to use external-browser links only.'
        }
    }
};

export interface AcademyConfiguration {
    'academy.url': string;
    'academy.allowedOrigins': string[];
    'academy.embed': boolean;
}

export const AcademyPreferences = Symbol('AcademyPreferences');
export type AcademyPreferences = PreferenceProxy<AcademyConfiguration>;

export function bindAcademyPreferences(bind: interfaces.Bind): void {
    bind(AcademyPreferences).toDynamicValue(context => {
        const preferences = context.container.get<PreferenceService>(PreferenceService);
        return createPreferenceProxy(preferences, AcademyPreferenceSchema);
    }).inSingletonScope();
    bind(PreferenceContribution).toConstantValue({ schema: AcademyPreferenceSchema });
}
