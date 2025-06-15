import { Test, TestingModule } from '@nestjs/testing';
import { CollectionsController } from './collections.controller';
import { CollectionsService } from './collections.service';
import { CreateCollectionDto } from './dto/create-collection.dto';

const mockCollectionsService = {
  create: jest.fn(),
  findAll: jest.fn(),
  findOne: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
  addProductToCollection: jest.fn(),
  removeProductFromCollection: jest.fn(),
};

describe('CollectionsController (Ecommerce)', () => {
  let controller: CollectionsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CollectionsController],
      providers: [{ provide: CollectionsService, useValue: mockCollectionsService }],
    }).compile();

    controller = module.get<CollectionsController>(CollectionsController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should call service.create with dto', async () => {
      const dto: CreateCollectionDto = { name: 'New Collection', productIds: [] };
      const mockResult = { id: '1', slug:'new-collection', ...dto, products:[], productCount: 0, isActive: true, createdAt: new Date(), updatedAt: new Date()};
      mockCollectionsService.create.mockResolvedValue(mockResult);
      await controller.create(dto);
      expect(mockCollectionsService.create).toHaveBeenCalledWith(dto);
    });
  });
  // Thêm tests khác
});
