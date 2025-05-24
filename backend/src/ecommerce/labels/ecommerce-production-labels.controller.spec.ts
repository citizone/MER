import { Test, TestingModule } from '@nestjs/testing';
import { LabelsController } from '@ecommerce-labels/labels.controller';
import { LabelsService } from '@ecommerce-labels/labels.service';

describe('EcommerceProductionLabelsController', () => {
	let controller: LabelsController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [LabelsController],
			providers: [LabelsService],
		}).compile();

		controller = module.get<LabelsController>(LabelsController);
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});
});
