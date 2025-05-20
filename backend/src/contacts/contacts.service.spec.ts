import { Test, TestingModule } from '@nestjs/testing';
import { ContactsService } from '@contacts/contacts.service';
import { CreateContactDto } from '@contacts/dto/create-contact.dto';
import { UpdateContactDto } from '@contacts/dto/update-contact.dto';
import { ContactDto } from '@contacts/dto/contact.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({ v4: jest.fn() }));


interface InternalContact { // Mirror the internal Contact interface
	id: string;
	firstName: string;
	lastName: string;
	email: string;
	phone?: string;
	company?: string;
	jobTitle?: string;
	address?: string;
	notes?: string;
	createdAt: Date;
	updatedAt: Date;
}

describe('ContactsService', () => {
	let service: ContactsService;
	let mockContactsStore: InternalContact[];
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'test-uuid-123';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		mockContactsStore = [
			{
				id: 'uuid-1',
				firstName: 'Alice',
				lastName: 'Smith',
				email: 'alice@example.com',
				createdAt: new Date(),
				updatedAt: new Date(),
			},
			{
				id: 'uuid-2',
				firstName: 'Bob',
				lastName: 'Johnson',
				email: 'bob@example.com',
				phone: '123456',
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		];

		const module: TestingModule = await Test.createTestingModule({
			providers: [ContactsService],
		}).compile();

		service = module.get<ContactsService>(ContactsService);
		(service as any).contacts = mockContactsStore; // Inject mock store
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a new contact successfully', async () => {
			const createDto: CreateContactDto = {
				firstName: 'Charlie',
				lastName: 'Brown',
				email: 'charlie@example.com',
			};
			const result = await service.create(createDto);
			expect(result).toBeInstanceOf(ContactDto);
			expect(result.id).toEqual(mockUuid);
			expect(result.email).toEqual(createDto.email);
			expect(mockContactsStore.find(c => c.email === createDto.email)).toBeDefined();
		});

		it('should throw ConflictException if email already exists', async () => {
			const createDto: CreateContactDto = { firstName: 'Alice', lastName: 'Wonder', email: 'alice@example.com' }; // existing email
			await expect(service.create(createDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('findAll', () => {
		it('should return all contacts', async () => {
			const result = await service.findAll();
			expect(result).toHaveLength(mockContactsStore.length);
			expect(result[0]).toBeInstanceOf(ContactDto);
		});
	});

	describe('findOne', () => {
		it('should return a contact if found by ID', async () => {
			const id = 'uuid-1';
			const result = await service.findOne(id);
			expect(result).toBeInstanceOf(ContactDto);
			expect(result.id).toEqual(id);
		});

		it('should throw NotFoundException if contact ID is not found', async () => {
			await expect(service.findOne('non-existent-id')).rejects.toThrow(NotFoundException);
		});
	});

	describe('findByEmail', () => {
		it('should return a contact if found by email', async () => {
			const email = 'alice@example.com';
			const result = await service.findByEmail(email);
			expect(result).not.toBeNull();
			expect(result?.email).toEqual(email);
		});

		it('should return null if contact email is not found', async () => {
			const result = await service.findByEmail('non.existent@example.com');
			expect(result).toBeNull();
		});
	});

	describe('update', () => {
		it('should update an existing contact', async () => {
			const id = 'uuid-1';
			const updateDto: UpdateContactDto = { firstName: 'Alicia', phone: '987654' };
			const result = await service.update(id, updateDto);
			expect(result.firstName).toEqual('Alicia');
			expect(result.phone).toEqual('987654');
			expect(mockContactsStore.find(c => c.id === id)?.firstName).toEqual('Alicia');
		});

		it('should throw NotFoundException if contact to update is not found', async () => {
			const updateDto: UpdateContactDto = { firstName: 'Ghost' };
			await expect(service.update('non-existent-id', updateDto)).rejects.toThrow(NotFoundException);
		});

		it('should throw ConflictException if updated email already exists for another contact', async () => {
			const id = 'uuid-1'; // Alice
			const updateDto: UpdateContactDto = { email: 'bob@example.com' }; // Bob's email
			await expect(service.update(id, updateDto)).rejects.toThrow(ConflictException);
		});

		it('should allow updating email to the same email for the contact being updated', async () => {
			const id = 'uuid-1'; // Alice
			const updateDto: UpdateContactDto = { email: 'alice@example.com' };
			const result = await service.update(id, updateDto);
			expect(result.email).toEqual('alice@example.com');
		});
	});

	describe('remove', () => {
		it('should remove a contact successfully', async () => {
			const idToRemove = 'uuid-1';
			const initialLength = mockContactsStore.length;
			await service.remove(idToRemove);
			expect(mockContactsStore.length).toBe(initialLength - 1);
			expect(mockContactsStore.find(c => c.id === idToRemove)).toBeUndefined();
		});

		it('should throw NotFoundException if contact to remove is not found', async () => {
			await expect(service.remove('non-existent-id')).rejects.toThrow(NotFoundException);
		});
	});
});