import { Test, TestingModule } from '@nestjs/testing';
import { FaqCategoriesService } from '@faqs-categories/categories.service'; // Adjusted path
import { CreateFaqCategoryDto } from '@faqs-categories/dto/create-faq-category.dto'; // Adjusted path
import { FaqCategoryDto } from '@faqs-categories/dto/faq-category.dto'; // Adjusted path
import { ConflictException, NotFoundException, BadRequestException } from '@nestjs/common'; // Added BadRequestException
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';


jest.mock('uuid', () => ({ v4: jest.fn() }));
jest.mock('slugify', () => jest.fn());

describe('FaqCategoriesService', () => {
    let service: FaqCategoriesService;
    let mockUuid: string;

    beforeEach(async () => {
       mockUuid = 'mock-faq-cat-uuid';
       (uuidv4 as jest.Mock).mockReturnValue(mockUuid);
       (slugify as jest.MockedFunction<typeof slugify>).mockImplementation((str: string) => str.toLowerCase().replace(/\s+/g, '-'));

       const module: TestingModule = await Test.createTestingModule({
          providers: [FaqCategoriesService],
       }).compile();

       service = module.get<FaqCategoriesService>(FaqCategoriesService);
       (service as any).categories = []; // Reset store cho mỗi test
    });

    it('should be defined', () => {
       expect(service).toBeDefined();
    });

    describe('create', () => {
       it('should create a FAQ category with correct properties', async () => {
          const dto: CreateFaqCategoryDto = {
              name: 'Test FAQ Category',
              description: 'A test description',
              sortOrder: 1,
              createdAt: new Date(),
              updatedAt: new Date()
          };
          const result = await service.create(dto);

          expect(result).toBeInstanceOf(FaqCategoryDto);
          expect(result).toEqual(expect.objectContaining({
            id: mockUuid,
            name: dto.name,
            slug: 'test-faq-category', // Generated from 'Test FAQ Category' by the mock
            description: dto.description,
            sortOrder: dto.sortOrder,
            // parentCategoryId will be null or undefined if not provided in dto
          }));
          // Check for date properties separately as their exact value is dynamic
          expect(result.createdAt).toBeInstanceOf(Date);
          expect(result.updatedAt).toBeInstanceOf(Date);

          // Verify it's added to the internal store
          const internalStore = (service as any).categories;
          expect(internalStore).toHaveLength(1);
          expect(internalStore[0]).toEqual(expect.objectContaining({
            id: mockUuid,
            name: dto.name,
            slug: 'test-faq-category',
            description: dto.description,
            sortOrder: dto.sortOrder,
          }));
       });

       it('should use provided slug if available and generate it correctly', async () => {
            const dto: CreateFaqCategoryDto = {
                name: 'Another Category',
                slug: 'Custom Slug For Test',
                createdAt: new Date(),
                updatedAt: new Date()
            };
            (slugify as unknown as jest.Mock).mockReturnValueOnce('custom-slug-for-test'); // Specific mock for this call
            const result = await service.create(dto);
            expect(result.slug).toEqual('custom-slug-for-test');
       });

       it('should handle slug conflict by appending a random string', async () => {
            const dto1: CreateFaqCategoryDto = {
                name: 'Unique Name 1',
                createdAt: new Date(),
                updatedAt: new Date()
            };
            jest.mocked(slugify).mockReturnValueOnce('unique-name-1'); // Mock for first call
            await service.create(dto1);

            const dto2: CreateFaqCategoryDto = {
                name: 'Unique Name 2',
                createdAt: new Date(),
                updatedAt: new Date()
            }; // Different name, but we'll force same slug
            jest.mocked(slugify).mockReturnValueOnce('unique-name-1'); // Force same slug for second call
            const result2 = await service.create(dto2);

            expect(result2.slug).not.toEqual('unique-name-1');
            expect(result2.slug).toMatch(/^unique-name-1-[a-z0-9]{5,6}$/); // Checks for appended random string
        });


       it('should throw ConflictException if name already exists', async () => {
          const dto: CreateFaqCategoryDto = {
              name: 'Test FAQ Category',
              createdAt: new Date(),
              updatedAt: new Date()
          };
          await service.create(dto); // Create it once
          // Try to create again with the same name
          await expect(service.create({ name: 'Test FAQ Category', slug: 'different-slug', createdAt: new Date(), updatedAt: new Date() })).rejects.toThrow(ConflictException);
       });

       // it('should throw BadRequestException if parentCategoryId does not exist', async () => {
       //      const dto: CreateFaqCategoryDto = { name: 'Sub Category', parentCategoryId: 'non-existent-parent-uuid' };
       //      // Mock that the parent category is not found by the service's internal check
       //      // This test assumes the service has logic to check parentCategoryId.
       //      // If the service's `categories` array is empty, this will naturally lead to a "not found" scenario.
       //      await expect(service.create(dto)).rejects.toThrow(BadRequestException);
       //  });

        // it('should correctly assign parentCategoryId if provided and valid', async () => {
        //     const parentDto: CreateFaqCategoryDto = { name: 'Parent Category', createdAt: new Date(), updatedAt: new Date() };
        //     (slugify as jest.Mock).mockReturnValueOnce('parent-category');
        //     const parentResult = await service.create(parentDto); // parentResult.id will be mockUuid
		//
        //     // Change mockUuid for the child to differentiate
        //     const childUuid = 'mock-child-uuid';
        //     (uuidv4 as jest.Mock).mockReturnValueOnce(childUuid);
        //     (slugify as jest.Mock).mockReturnValueOnce('child-category');
		//
        //     const childDto: CreateFaqCategoryDto = { name: 'Child Category', parentCategoryId: parentResult.id };
        //     const childResult = await service.create(childDto);
		//
        //     expect(childResult.parentCategoryId).toEqual(parentResult.id);
        // });

    });
    // Thêm các test khác cho findAll, findOne, update, remove...
});
