import type { Config } from 'jest';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '..',
  testEnvironment: 'node',
  testRegex: '.e2e-spec.ts$',
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  moduleNameMapper: {
    '^@database/(.*)$': '<rootDir>/src/database/$1',
    '^@modules/(.*)$': '<rootDir>/src/modules/$1',
    '^@common/(.*)$': '<rootDir>/src/common/$1',
    '^@config/(.*)$': '<rootDir>/src/config/$1',
    '^@citassistema/shared-types$': '<rootDir>/../../packages/shared-types/src/index.ts',
    '^@citassistema/shared-types/(.*)$': '<rootDir>/../../packages/shared-types/src/$1',
    '^@nestjs/event-emitter$': '<rootDir>/test/mocks/event-emitter.mock.ts',
  },
};

export default config;
