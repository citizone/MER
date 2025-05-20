import { Test, TestingModule } from '@nestjs/testing';
import { ContactsController } from '@contacts/contacts.controller';
import { ContactsService } from '@contacts/contacts.service';
import { CreateContactDto } from '@contacts/dto/create-contact.dto';
import { UpdateContactDto } from '@contacts/dto/update-contact.dto';
import { ContactDto } from '@contacts/dto/contact.dto';
import { ConflictException, NotFoundException, HttpStatus, ParseUUIDPipe } from '@nestjs/common';

const mockContactsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('ContactsController', () => {
	let controller: ContactsController;
	let service: ContactsService; // This will be the mockContactsService

	const dateNow = new Date();
	const mockContactDto = (partial: Partial<ContactDto>): ContactDto => {
		return new ContactDto({
			id: 'test-uuid',
			firstName: 'Test',
			lastName: 'User',
			email: 'test@example.com',
			createdAt: dateNow,
			updatedAt: dateNow,
			...partial,
		});
	};

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [ContactsController],
			providers: [
				{
					provide: ContactsService,
					useValue: mockContactsService,
				},
			],
		}).compile();

		controller = module.get<ContactsController>(ContactsController);
		service = module.get<ContactsService>(ContactsService);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('POST /contacts (create)', () => {
		it('should create a contact and return it', async () => {
			const createDto: CreateContactDto = { firstName: 'New', lastName: 'Contact', email: 'new@example.com' };
			const expectedResult = mockContactDto({ ...createDto });
			mockContactsService.create.mockResolvedValue(expectedResult);

			const result = await controller.create(createDto);
			expect(mockContactsService.create).toHaveBeenCalledWith(createDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate ConflictException from service', async () => {
			const createDto: CreateContactDto = { firstName: 'Fail', lastName: 'Contact', email: 'fail@example.com' };
			mockContactsService.create.mockRejectedValue(new ConflictException());
			await expect(controller.create(createDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('GET /contacts (findAll)', () => {
		it('should return an array of contacts', async () => {
			const expectedResultArray = [mockContactDto({ id: 'uuid-1' }), mockContactDto({
				id: 'uuid-2',
				email: 'another@example.com',
			})];
			mockContactsService.findAll.mockResolvedValue(expectedResultArray);

			const result = await controller.findAll();
			expect(mockContactsService.findAll).toHaveBeenCalled();
			expect(result).toEqual(expectedResultArray);
		});
	});

	describe('GET /contacts/:id (findOne)', () => {
		const contactId = 'test-uuid-1';
		it('should return a single contact by ID', async () => {
			const expectedResult = mockContactDto({ id: contactId });
			mockContactsService.findOne.mockResolvedValue(expectedResult);

			const result = await controller.findOne(contactId);
			expect(mockContactsService.findOne).toHaveBeenCalledWith(contactId);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service', async () => {
			mockContactsService.findOne.mockRejectedValue(new NotFoundException());
			await expect(controller.findOne(contactId)).rejects.toThrow(NotFoundException);
		});
	});

	describe('PATCH /contacts/:id (update)', () => {
		const contactId = 'test-uuid-for-update';
		const updateDto: UpdateContactDto = { firstName: 'UpdatedName' };

		it('should update a contact and return the updated contact', async () => {
			const expectedResult = mockContactDto({ id: contactId, firstName: 'UpdatedName' });
			mockContactsService.update.mockResolvedValue(expectedResult);

			const result = await controller.update(contactId, updateDto);
			expect(mockContactsService.update).toHaveBeenCalledWith(contactId, updateDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service for update', async () => {
			mockContactsService.update.mockRejectedValue(new NotFoundException());
			await expect(controller.update(contactId, updateDto)).rejects.toThrow(NotFoundException);
		});
	});

	describe('DELETE /contacts/:id (remove)', () => {
		const contactId = 'test-uuid-for-delete';
		it('should remove a contact and return status 204', async () => {
			mockContactsService.remove.mockResolvedValue(undefined);

			// Controller method decorated with @HttpCode(HttpStatus.NO_CONTENT)
			// and returns Promise<void>, so actual result will be undefined.
			await expect(controller.remove(contactId)).resolves.toBeUndefined();
			expect(mockContactsService.remove).toHaveBeenCalledWith(contactId);
		});

		it('should propagate NotFoundException from service for remove', async () => {
			mockContactsService.remove.mockRejectedValue(new NotFoundException());
			await expect(controller.remove(contactId)).rejects.toThrow(NotFoundException);
		});
	});
});