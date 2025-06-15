import {
	Body,
	Controller,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
} from '@nestjs/common';
import { ContactsService } from '@contacts/contacts.service';
import { CreateContactDto } from '@contacts/dto/create-contact.dto';
import { UpdateContactDto } from '@contacts/dto/update-contact.dto';
import { ContactDto } from '@contacts/dto/contact.dto';
import {
	ApiBody,
	ApiCreatedResponse,
	ApiNoContentResponse,
	ApiOkResponse,
	ApiOperation,
	ApiParam,
	ApiResponse,
	ApiTags,
} from '@nestjs/swagger';

@ApiTags('contacts')
@Controller('contacts')
export class ContactsController {
	constructor(private readonly contactsService: ContactsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Create a new contact' })
	@ApiBody({ type: CreateContactDto })
	@ApiCreatedResponse({ description: 'The contact has been successfully created.', type: ContactDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Contact email already exists.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid input data.' })
	async create(@Body() createContactDto: CreateContactDto): Promise<ContactDto> {
		return this.contactsService.create(createContactDto);
	}

	@Get()
	@ApiOperation({ summary: 'Get all contacts' })
	@ApiOkResponse({ description: 'List of all contacts.', type: [ContactDto] })
	async findAll(): Promise<ContactDto[]> {
		return this.contactsService.findAll();
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get a specific contact by ID' })
	@ApiParam({ name: 'id', description: 'The ID of the contact (UUID format)', type: String, format: 'uuid' })
	@ApiOkResponse({ description: 'The found contact.', type: ContactDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Contact not found.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ContactDto> {
		return this.contactsService.findOne(id);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Update an existing contact' })
	@ApiParam({
		name: 'id',
		description: 'The ID of the contact to update (UUID format)',
		type: String,
		format: 'uuid',
	})
	@ApiBody({ type: UpdateContactDto })
	@ApiOkResponse({ description: 'The contact has been successfully updated.', type: ContactDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Contact not found.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Updated email already exists for another contact.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid input data.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateContactDto: UpdateContactDto,
	): Promise<ContactDto> {
		return this.contactsService.update(id, updateContactDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Delete a contact' })
	@ApiParam({
		name: 'id',
		description: 'The ID of the contact to delete (UUID format)',
		type: String,
		format: 'uuid',
	})
	@ApiNoContentResponse({ description: 'The contact has been successfully deleted.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Contact not found.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.contactsService.remove(id);
	}
}