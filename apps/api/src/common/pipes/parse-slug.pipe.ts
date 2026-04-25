import { BadRequestException, type PipeTransform } from '@nestjs/common'

const SLUG_REGEX = /^[a-z0-9-]{1,255}$/

export class ParseSlugPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!SLUG_REGEX.test(value)) {
      throw new BadRequestException('Invalid slug format')
    }
    return value
  }
}
