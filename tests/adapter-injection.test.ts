import 'reflect-metadata';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Module, type Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { EntityManager } from '@mikro-orm/core';
import { PrismaClient } from '@prisma/client';
import { DataSource } from 'typeorm';
import { MikroOrmAdminAdapter, PrismaAdminAdapter, TypeOrmAdminAdapter } from '../src/index.js';

describe('ORM adapter dependency injection', () => {
  for (const [adapter, token, property] of [
    [MikroOrmAdminAdapter, EntityManager, 'entityManager'],
    [PrismaAdminAdapter, PrismaClient, 'prisma'],
    [TypeOrmAdminAdapter, DataSource, 'dataSource'],
  ] as Array<[Type, Type, string]>) {
    it(`injects its client into ${adapter.name}`, async () => {
      const client = {};
      class TestModule {}
      Module({ providers: [adapter, { provide: token, useValue: client }] })(TestModule);

      const app = await NestFactory.createApplicationContext(TestModule, { logger: false });
      try {
        assert.equal(app.get(adapter)[property], client);
      } finally {
        await app.close();
      }
    });
  }
});
