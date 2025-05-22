import { Test, TestingModule } from '@nestjs/testing';
import { PostsService } from '@blogs-posts/posts.service';
import { BlogCategoriesService } from '@blogs-categories/categories.service';
import { BlogTagsService } from '@blogs-tags/tags.service';
// import { UsersService } from '../../users/users.service';
import { CreatePostDto, PostStatus } from './dto/create-post.dto';
import { ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

jest.mock('uuid', () => ({ v4: jest.fn() }));
jest.mock('slugify');

const mockCategoriesService = {
  findOne: jest.fn(),
  checkCategoryExists: jest.fn(),
};
const mockTagsService = {
  findManyByIds: jest.fn(),
};
// const mockUsersService = { findOne: jest.fn() };

describe('PostsService', () => {
  let service: PostsService;
  let categoriesService: BlogCategoriesService;
  let tagsService: BlogTagsService;
  let mockUuid: string;

  beforeEach(async () => {
    mockUuid = 'mock-post-uuid';
    (uuidv4 as jest.Mock).mockReturnValue(mockUuid);
    (slugify as unknown as jest.Mock).mockImplementation((str: string) => str.toLowerCase().replace(/\s+/g, '-'));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PostsService,
        { provide: BlogCategoriesService, useValue: mockCategoriesService },
        { provide: BlogTagsService, useValue: mockTagsService },
        // { provide: UsersService, useValue: mockUsersService },
      ],
    }).compile();

    service = module.get<PostsService>(PostsService);
    categoriesService = module.get<BlogCategoriesService>(BlogCategoriesService);
    tagsService = module.get<BlogTagsService>(BlogTagsService);
    (service as any).posts = []; // Reset store
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createDto: CreatePostDto = { title: 'My First Post', content: 'Hello world' };

    it('should create a post successfully', async () => {
      mockCategoriesService.checkCategoryExists.mockResolvedValue(true); // Giả sử categoryId hợp lệ nếu có
      mockTagsService.findManyByIds.mockImplementation(ids => Promise.resolve(ids.map(id => ({id, name: `Tag ${id}`, slug: `tag-${id}`} ) )) ); // Giả sử tagIds hợp lệ nếu có

      const result = await service.create(createDto);
      expect(result.title).toEqual(createDto.title);
      expect(result.id).toEqual(mockUuid);
      expect(result.slug).toEqual('my-first-post');
      expect((service as any).posts).toHaveLength(1);
    });

    it('should throw BadRequestException if categoryId is invalid', async () => {
      const dtoWithInvalidCategory: CreatePostDto = { ...createDto, categoryId: 'invalid-cat-id' };
      mockCategoriesService.checkCategoryExists.mockResolvedValue(false);
      await expect(service.create(dtoWithInvalidCategory)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if any tagId is invalid', async () => {
      const dtoWithInvalidTags: CreatePostDto = { ...createDto, tagIds: ['valid-tag-id', 'invalid-tag-id'] };
      mockCategoriesService.checkCategoryExists.mockResolvedValue(true);
      // Giả lập findManyByIds trả về ít hơn số lượng ID được yêu cầu
      mockTagsService.findManyByIds.mockImplementation(ids => Promise.resolve(ids.slice(0,1).map(id => ({id, name: `Tag ${id}`, slug: `tag-${id}`} ) )) );
      await expect(service.create(dtoWithInvalidTags)).rejects.toThrow(BadRequestException);
    });
  });

  // Thêm tests cho findAll, findOne, update, remove...
});
