import { Test, TestingModule } from '@nestjs/testing';
import { EcommerceBrandsController } from './ecommerce-brands.controller';
import { EcommerceBrandsService } from './ecommerce-brands.service';

describe('EcommerceBrandsController', () => {
  let controller: EcommerceBrandsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EcommerceBrandsController],
      providers: [EcommerceBrandsService],
    }).compile();

    controller = module.get<EcommerceBrandsController>(EcommerceBrandsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
