import type { BookFileConfig } from '../models/BookConfig';

export function mergeBookFileConfig(
	previous: BookFileConfig | null,
	config: BookFileConfig,
): BookFileConfig {
	return {
		...(previous ?? {}),
		...config,
		folders: { ...(previous?.folders ?? {}), ...config.folders },
		systemFieldMap: { ...(previous?.systemFieldMap ?? {}), ...config.systemFieldMap },
		fieldMappings: config.fieldMappings ?? previous?.fieldMappings ?? [],
	};
}
