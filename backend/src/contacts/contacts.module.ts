import { Module } from '@nestjs/common';
import { ContactsService } from '@contacts/contacts.service';
import { ContactsController } from '@contacts/contacts.controller';
import { ContactsSeederService } from '@contacts/seeders/contacts.seeder'; // Đảm bảo đường dẫn này đúng

@Module({
	controllers: [ContactsController],
	providers: [
		ContactsService,
		ContactsSeederService, // QUAN TRỌNG: Phải có ở đây
	],
	exports: [
		ContactsService,
		ContactsSeederService, // QUAN TRỌNG: Phải có ở đây để appContext.get() có thể tìm thấy
	],
})
export class ContactsModule {
}