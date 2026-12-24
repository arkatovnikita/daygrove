import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  Optional,
  PipeTransform,
} from '@nestjs/common';

export const MAX_ID = 2_147_483_647;

const DIGITS_ONLY = /^\d+$/;

interface ParseIdOptions {
  optional?: boolean;
}

@Injectable()
export class ParseIdPipe implements PipeTransform<
  string | undefined,
  number | undefined
> {
  constructor(@Optional() private readonly options: ParseIdOptions = {}) {}

  transform(
    value: string | undefined,
    metadata: ArgumentMetadata,
  ): number | undefined {
    if (value === undefined && this.options.optional) {
      return undefined;
    }

    const id = DIGITS_ONLY.test(value ?? '') ? Number(value) : Number.NaN;
    if (!Number.isInteger(id) || id < 1 || id > MAX_ID) {
      throw new BadRequestException(
        `${metadata.data ?? 'id'} must be a whole number from 1 to ${MAX_ID}`,
      );
    }

    return id;
  }
}
