import { Injectable, Logger } from '@nestjs/common';
import { ContactsService } from '@contacts/contacts.service';
import { defaultContactsData } from '@contacts/data/default-contacts.data';

@Injectable()
export class ContactsSeederService {
	private readonly logger = new Logger(ContactsSeederService.name);

	constructor(private readonly contactsService: ContactsService) {
	}

	async seed() {
		this.logger.log('Starting contacts seeding process...');
		for (const contactData of defaultContactsData) {
			try {
				const existingContact = await this.contactsService.findByEmail(contactData.email);
				if (existingContact) {
					this.logger.log(`Contact with email "${contactData.email}" already exists. Skipping.`);
				} else {
					await this.contactsService.create(contactData);
					this.logger.log(`Successfully seeded contact: ${contactData.firstName} <span class="math-inline">\{contactData\.lastName\} \(</span>{contactData.email}).`);
				}
			} catch (error) {
				this.logger.error(`Error seeding contact "${contactData.email}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Contacts seeding process finished.');
	}

	async clear() {
		this.logger.log('Clearing all contacts...');
		const contacts = await this.contactsService.findAll();
		for (const contact of contacts) {
			try {
				await this.contactsService.remove(contact.id);
				this.logger.log(`Removed contact "${contact.firstName} ${contact.lastName}".`);
			} catch (error) {
				this.logger.error(`Error removing contact ID "${contact.id}": ${error.message}`);
			}
		}
		this.logger.log('Finished clearing contacts.');
	}
}