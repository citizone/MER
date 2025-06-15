import { Module, forwardRef } from '@nestjs/common';
import { TopicItemsService } from '@topics-topics/items.service';
import { TopicItemsController } from '@topics-topics/items.controller';
import { TopicCategoriesModule } from '@topics-topics-category/categories.module'; // Import TopicCategoriesModule
// import { UsersModule } from '../../users/users.module'; // Import UsersModule nếu TopicItemsService cần UsersService
import { TopicItemsSeederService } from '@topics-topics/seeders/topic-items.seeder'; // Import SeederService

@Module({
	imports: [
		forwardRef(() => TopicCategoriesModule),
	],
	controllers: [TopicItemsController],
	providers: [
		TopicItemsService,        // <<< Service được khai báo ở đây
		TopicItemsSeederService,
	],
	exports: [
		TopicItemsService,
		TopicItemsSeederService,
	],
})
export class TopicItemsModule {}