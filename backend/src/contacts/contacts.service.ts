import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { CreateContactDto } from '@contacts/dto/create-contact.dto';
import { UpdateContactDto } from '@contacts/dto/update-contact.dto';
import { ContactDto } from '@contacts/dto/contact.dto';
import { v4 as uuidv4 } from 'uuid'; // npm install uuid && npm install --save-dev @types/uuid

interface Contact {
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

@Injectable()
export class ContactsService {
	private contacts: Contact[] = []; // Store contacts trong bộ nhớ

	async create(createContactDto: CreateContactDto): Promise<ContactDto> {
		const { email } = createContactDto;
		const existingContact = this.contacts.find(c => c.email.toLowerCase() === email.toLowerCase());
		if (existingContact) {
			throw new ConflictException(`Contact with email "${email}" already exists.`);
		}

		const newContact: Contact = {
			id: uuidv4(),
			...createContactDto,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.contacts.push(newContact);
		return new ContactDto(newContact);
	}

	async findAll(): Promise<ContactDto[]> {
		return this.contacts.map(c => new ContactDto(c));
	}

	async findOne(id: string): Promise<ContactDto> {
		const contact = this.contacts.find(c => c.id === id);
		if (!contact) {
			throw new NotFoundException(`Contact with ID "${id}" not found.`);
		}
		return new ContactDto(contact);
	}

	async update(id: string, updateContactDto: UpdateContactDto): Promise<ContactDto> {
		const contactIndex = this.contacts.findIndex(c => c.id === id);
		if (contactIndex === -1) {
			throw new NotFoundException(`Contact with ID "${id}" not found.`);
		}

		// Nếu email được cập nhật, kiểm tra tính duy nhất (trừ chính nó)
		if (updateContactDto.email) {
			const existingContactWithNewEmail = this.contacts.find(
				c => c.email.toLowerCase() === updateContactDto.email!.toLowerCase() && c.id !== id,
			);
			if (existingContactWithNewEmail) {
				throw new ConflictException(`Another contact with email "${updateContactDto.email}" already exists.`);
			}
		}

		const updatedContactData = { ...this.contacts[contactIndex] };

		// Cập nhật từng trường nếu có trong DTO
		Object.keys(updateContactDto).forEach(key => {
			if (updateContactDto[key] !== undefined) {
				updatedContactData[key] = updateContactDto[key];
			}
		});
		updatedContactData.updatedAt = new Date();

		this.contacts[contactIndex] = updatedContactData;
		return new ContactDto(this.contacts[contactIndex]);
	}

	async remove(id: string): Promise<void> {
		const contactIndex = this.contacts.findIndex(c => c.id === id);
		if (contactIndex === -1) {
			throw new NotFoundException(`Contact with ID "${id}" not found.`);
		}
		this.contacts.splice(contactIndex, 1);
	}

	// Phương thức này hữu ích cho seeder để tránh tạo trùng lặp
	async findByEmail(email: string): Promise<ContactDto | null> {
		const contact = this.contacts.find(c => c.email.toLowerCase() === email.toLowerCase());
		return contact ? new ContactDto(contact) : null;
	}
}