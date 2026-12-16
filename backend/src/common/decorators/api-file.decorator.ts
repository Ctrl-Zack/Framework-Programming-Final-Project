import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';

/** Documents a multipart upload in Swagger so it can be tried from /api/docs. */
export function ApiFile(
  field: 'file' | 'files',
  extra: Record<string, object> = {},
) {
  const fileSchema = { type: 'string', format: 'binary' };
  return applyDecorators(
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        required: [field],
        properties: {
          [field]:
            field === 'files'
              ? { type: 'array', items: fileSchema }
              : fileSchema,
          ...extra,
        },
      },
    }),
  );
}
