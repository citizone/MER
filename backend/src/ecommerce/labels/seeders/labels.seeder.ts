import { Injectable, Logger } from '@nestjs/common';
import { LabelsService } from '@ecommerce-labels/labels.service';
import { defaultEcommerceLabelsData } from '@ecommerce-labels/data/default-labels.data';

@Injectable()
export class LabelsSeederService {
	private readonly logger = new Logger(LabelsSeederService.name);

	constructor(private readonly labelsService: LabelsService) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding nhãn sản phẩm (ecommerce)...');
		for (const labelData of defaultEcommerceLabelsData) {
			try {
				const existingLabel = await this.labelsService.findOne(labelData.slug || this.labelsService['generateSlug'](labelData.name))
					.catch(() => null);
				if (existingLabel) {
					this.logger.log(`Nhãn "${labelData.name}" (slug: ${existingLabel.slug}) đã tồn tại. Bỏ qua.`);
				} else {
					const created = await this.labelsService.create(labelData);
					this.logger.log(`Đã seed thành công nhãn: ${created.name} (ID: ${created.id})`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding nhãn "${labelData.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding nhãn sản phẩm (ecommerce) đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả nhãn sản phẩm (ecommerce)...');
		const result = await this.labelsService.findAll(1, 10000);
		for (const label of result.data) {
			try {
				await this.labelsService.remove(label.id);
				this.logger.log(`Đã xóa nhãn "${label.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa nhãn ID "${label.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả nhãn sản phẩm (ecommerce).');
	}
}
