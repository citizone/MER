import { CreateContactDto } from '@contacts/dto/create-contact.dto';

export const defaultContactsData: CreateContactDto[] = [
	{
		firstName: 'Alice',
		lastName: 'Smith',
		email: 'alice.smith@example.com',
		phone: '555-0101',
		company: 'Innovate Corp',
		jobTitle: 'Project Manager',
		notes: 'Met at tech conference 2023. Interested in collaboration.',
	},
	{
		firstName: 'Bob',
		lastName: 'Johnson',
		email: 'bob.johnson@example.com',
		phone: '555-0102',
		company: 'Solutions Ltd.',
		jobTitle: 'Lead Developer',
	},
	{
		firstName: 'Carol',
		lastName: 'Williams',
		email: 'carol.williams@example.com',
		phone: '555-0103',
		address: '789 Oak St, Anytown',
		notes: 'Potential client.',
	},
];