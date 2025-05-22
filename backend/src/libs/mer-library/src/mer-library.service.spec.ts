import { Test, TestingModule } from '@nestjs/testing';
import { MerUtilsService } from '@mer-library/mer-library.service';

describe('MerLibraryService', () => {
	let service: MerUtilsService;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			providers: [MerUtilsService],
		}).compile();

		service = module.get<MerUtilsService>(MerUtilsService);
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	// Add more tests here for each method in MerLibraryService
	// For example, if MerLibraryService is the same as MerUtilsService:

	// describe('hashPassword', () => {
	//   it('should return a hashed password', async () => {
	//     const password = 'mysecretpassword';
	//     const hashedPassword = await service.hashPassword(password);
	//     expect(hashedPassword).toBeDefined();
	//     expect(hashedPassword).not.toEqual(password);
	//     // You might want to check if bcrypt.compare returns true
	//     // const isMatch = await bcryptjs.compare(password, hashedPassword);
	//     // expect(isMatch).toBe(true);
	//   });
	// });

	// describe('comparePassword', () => {
	//   it('should return true for matching passwords', async () => {
	//     const password = 'mysecretpassword';
	//     const hashedPassword = await service.hashPassword(password); // Or use a pre-hashed string
	//     const isMatch = await service.comparePassword(password, hashedPassword);
	//     expect(isMatch).toBe(true);
	//   });

	//   it('should return false for non-matching passwords', async () => {
	//     const password = 'mysecretpassword';
	//     const wrongPassword = 'wrongpassword';
	//     const hashedPassword = await service.hashPassword(password);
	//     const isMatch = await service.comparePassword(wrongPassword, hashedPassword);
	//     expect(isMatch).toBe(false);
	//   });
	// });

	// describe('isValidEmail', () => {
	//   it('should return true for a valid email', () => {
	//     expect(service.isValidEmail('test@example.com')).toBe(true);
	//   });

	//   it('should return false for an invalid email', () => {
	//     expect(service.isValidEmail('testexample.com')).toBe(false);
	//     expect(service.isValidEmail('test@example')).toBe(false);
	//     expect(service.isValidEmail('')).toBe(false);
	//     // expect(service.isValidEmail(null)).toBe(false); // Depends on your implementation
	//     // expect(service.isValidEmail(undefined)).toBe(false); // Depends on your implementation
	//   });
	// });

	// describe('generateSlug', () => {
	//   it('should generate a correct slug', () => {
	//     expect(service.generateSlug('Xin Chào Thế Giới!')).toEqual('xin-chao-the-gioi');
	//     expect(service.generateSlug('  Test   Slug  123  ')).toEqual('test-slug-123');
	//     expect(service.generateSlug('Đặc Biệt Ký Tự*&^%')).toEqual('dac-biet-ky-tu');
	//   });

	//   it('should return an empty string for empty input', () => {
	//     expect(service.generateSlug('')).toEqual('');
	//   });
	// });
});
