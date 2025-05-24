import { Test, TestingModule } from '@nestjs/testing';
import { TopicCategoriesService } from './categories.service';
import { CreateTopicCategoryDto } from './dto/create-topic-category.dto';
import { ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

jest.mock('uuid', () => ({ v4: jest.fn() }));
jest.mock('slugify');

describe('TopicCategoriesService', () => {
  let service: TopicCategoriesService;
  let mockUuid: string;

  beforeEach(async () => {
    mockUuid = 'mock-topic-cat-uuid';
    (uuidv4 as jest.Mock).mockReturnValue(mockUuid);
    (slugify as jest.Mock).mockImplementation((str: string) => str.toLowerCase().replace(/\s+/g, '-'));

    const module: TestingModule = await Test.createTestingModule({
      providers: [TopicCategoriesService],
    }).compile();

    service = module.get<TopicCategoriesService>(TopicCategoriesService);
    (service as any).categories = []; // Reset store
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a topic category', async () => {
      const dto: CreateTopicCategoryDto = { name: 'My Topic Category' };
      const result = await service.create(dto);
      expect(result.name).toEqual(dto.name);
      expect(result.id).toEqual(mockUuid);
      expect(result.slug).toEqual('my-topic-category');
    });

    it('should throw ConflictException if name exists', async () => {
      await service.create({ name: 'My Topic Category' });
      await expect(service.create({ name: 'My Topic Category' })).rejects.toThrow(ConflictException);
    });
  });
  // Thêm tests khác
});
