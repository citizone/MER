"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FaqsFaqController = void 0;
const common_1 = require("@nestjs/common");
const faqs_faq_service_1 = require("./faqs-faq.service");
const create_faqs_faq_dto_1 = require("./dto/create-faqs-faq.dto");
const update_faqs_faq_dto_1 = require("./dto/update-faqs-faq.dto");
let FaqsFaqController = class FaqsFaqController {
    faqsFaqService;
    constructor(faqsFaqService) {
        this.faqsFaqService = faqsFaqService;
    }
    create(createFaqsFaqDto) {
        return this.faqsFaqService.create(createFaqsFaqDto);
    }
    findAll() {
        return this.faqsFaqService.findAll();
    }
    findOne(id) {
        return this.faqsFaqService.findOne(+id);
    }
    update(id, updateFaqsFaqDto) {
        return this.faqsFaqService.update(+id, updateFaqsFaqDto);
    }
    remove(id) {
        return this.faqsFaqService.remove(+id);
    }
};
exports.FaqsFaqController = FaqsFaqController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_faqs_faq_dto_1.CreateFaqsFaqDto]),
    __metadata("design:returntype", void 0)
], FaqsFaqController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], FaqsFaqController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], FaqsFaqController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_faqs_faq_dto_1.UpdateFaqsFaqDto]),
    __metadata("design:returntype", void 0)
], FaqsFaqController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], FaqsFaqController.prototype, "remove", null);
exports.FaqsFaqController = FaqsFaqController = __decorate([
    (0, common_1.Controller)('faqs-faq'),
    __metadata("design:paramtypes", [faqs_faq_service_1.FaqsFaqService])
], FaqsFaqController);
//# sourceMappingURL=faqs-faq.controller.js.map