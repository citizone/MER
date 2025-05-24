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
		// Assuming you might want a field for 'country' or 'city' based on typical contact info
		// address: '123 Main St, Anytown, USA', // Example, if address was a single string
	},
	{
		firstName: 'Bob',
		lastName: 'Johnson',
		email: 'bob.johnson@example.com',
		phone: '555-0102',
		company: 'Solutions Ltd.',
		jobTitle: 'Lead Developer',
		// notes: 'Key contact for technical queries.' // Example note
	},
	{
		firstName: 'Carol',
		lastName: 'Williams',
		email: 'carol.williams@example.com',
		phone: '555-0103',
		address: '789 Oak St, Anytown', // This implies address is a single string field
		notes: 'Potential client.',
		// company: 'Self-Employed', // Example if applicable
		// jobTitle: 'Consultant', // Example if applicable
	},
	{
		firstName: 'David',
		lastName: 'Brown',
		email: 'david.brown@example.com',
		phone: '555-0104',
		company: 'Tech Solutions Inc.',
		jobTitle: 'Marketing Director',
		notes: 'Interested in our new product line. Follow up next week.',
		address: '456 Pine St, Otherville',
	},
	{
		firstName: 'Eva',
		lastName: 'Garcia',
		email: 'eva.garcia@example.com',
		phone: '555-0105',
		// No company or jobTitle, representing a personal contact or one where this info isn't primary
		notes: 'Networking contact from industry event.',
	},
	{
		firstName: 'Frank',
		lastName: 'Miller',
		email: 'frank.miller@example.net', // Different email domain
		phone: '555-0106',
		company: 'Global Enterprises',
		jobTitle: 'CEO',
		address: '101 Business Rd, Corp City',
		notes: 'High-level executive, potential strategic partner.',
	},
	{
		firstName: 'Grace',
		lastName: 'Lee',
		email: 'grace.lee@example.org', // Different email domain
		phone: '555-0107',
		company: 'Community Builders',
		jobTitle: 'Volunteer Coordinator',
		// No notes, showing it's optional
	},
	{
		firstName: 'Henry',
		lastName: 'Wilson',
		email: 'henry.wilson@example.com',
		phone: '555-0108',
		// company: null, // Explicitly null if the DTO allows
		// jobTitle: null, // Explicitly null if the DTO allows
		address: '321 Maple Ave, Townsville',
		notes: 'Freelance designer, past collaborator.',
	},
];