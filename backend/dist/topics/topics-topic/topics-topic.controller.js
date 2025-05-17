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
var _a, _b, _c, _d, _e, _f, _g;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TopicsTopicController = exports.Public = exports.IS_PUBLIC_KEY = void 0;
const common_1 = require("@nestjs/common");
const common_2 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const topics_topic_service_1 = require("./topics-topic.service");
const create_topics_topic_dto_1 = require("./dto/create-topics-topic.dto");
const update_topics_topic_dto_1 = require("./dto/update-topics-topic.dto");
const get_topic_page_limit_dto_1 = require("./dto/get-topic-page-limit.dto");
const search_topic_dto_1 = require("./dto/search-topic.dto");
const api_response_helper_1 = require("../../common/helpers/api-response.helper");
const topic_response_dto_1 = require("./dto/topic-response.dto");
exports.IS_PUBLIC_KEY = 'isPublic';
const Public = () => (0, common_2.SetMetadata)(exports.IS_PUBLIC_KEY, true);
exports.Public = Public;
let TopicsTopicController = class TopicsTopicController {
    topicsTopicService;
    constructor(topicsTopicService) {
        this.topicsTopicService = topicsTopicService;
    }
    async create(createTopicDto) {
        const topic = await this.topicsTopicService.create(createTopicDto);
        return api_response_helper_1.ApiResponseHelper.success(topic, common_1.HttpStatus.CREATED);
    }
    async findAll() {
        const result = await this.topicsTopicService.getAll();
        return api_response_helper_1.ApiResponseHelper.success(result.data, common_1.HttpStatus.OK, result.meta);
    }
    async getPageLimit(body) {
        const { page, limit, condition } = body;
        const result = await this.topicsTopicService.getTopicPageLimit(page, limit, condition);
        return api_response_helper_1.ApiResponseHelper.success(result.data, common_1.HttpStatus.OK, result.meta);
    }
    async findOne(id) {
        const topic = await this.topicsTopicService.findOne(id);
        return api_response_helper_1.ApiResponseHelper.success(topic);
    }
    async update(id, updateTopicDto) {
        const topic = await this.topicsTopicService.update(id, updateTopicDto);
        return api_response_helper_1.ApiResponseHelper.success(topic);
    }
    async searchTopics(searchQuery) {
        const result = await this.topicsTopicService.searchTopics(searchQuery);
        return api_response_helper_1.ApiResponseHelper.success(result.data, common_1.HttpStatus.OK, result.meta);
    }
    async remove(id) {
        const topic = await this.topicsTopicService.remove(id);
        return api_response_helper_1.ApiResponseHelper.success(topic);
    }
};
exports.TopicsTopicController = TopicsTopicController;
__decorate([
    (0, exports.Public)(),
    (0, common_1.Post)('/create'),
    (0, swagger_1.ApiOperation)({ summary: 'Create a new topic' }),
    (0, swagger_1.ApiResponse)({ status: common_1.HttpStatus.CREATED, description: 'Topic successfully created', type: topic_response_dto_1.TopicResponseDto }),
    (0, swagger_1.ApiResponse)({ status: common_1.HttpStatus.CONFLICT, description: 'Topic already exists' }),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true })),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_topics_topic_dto_1.CreateTopicDto]),
    __metadata("design:returntype", typeof (_a = typeof Promise !== "undefined" && Promise) === "function" ? _a : Object)
], TopicsTopicController.prototype, "create", null);
__decorate([
    (0, common_1.Get)('/getAll'),
    (0, swagger_1.ApiOperation)({ summary: 'Get all topics with pagination' }),
    (0, swagger_1.ApiResponse)({ status: common_1.HttpStatus.OK, description: 'List of topics retrieved', type: [topic_response_dto_1.TopicResponseDto] }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", typeof (_b = typeof Promise !== "undefined" && Promise) === "function" ? _b : Object)
], TopicsTopicController.prototype, "findAll", null);
__decorate([
    (0, common_1.Post)('/limit'),
    (0, swagger_1.ApiOperation)({ summary: 'Get topics with pagination and keyword filtering' }),
    (0, swagger_1.ApiResponse)({ status: common_1.HttpStatus.OK, description: 'List of topics retrieved', type: [topic_response_dto_1.TopicResponseDto] }),
    (0, swagger_1.ApiBody)({ type: get_topic_page_limit_dto_1.GetTopicPageLimitDto }),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true })),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [get_topic_page_limit_dto_1.GetTopicPageLimitDto]),
    __metadata("design:returntype", typeof (_c = typeof Promise !== "undefined" && Promise) === "function" ? _c : Object)
], TopicsTopicController.prototype, "getPageLimit", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Get a topic by ID' }),
    (0, swagger_1.ApiResponse)({ status: common_1.HttpStatus.OK, description: 'Topic found', type: topic_response_dto_1.TopicResponseDto }),
    (0, swagger_1.ApiResponse)({ status: common_1.HttpStatus.NOT_FOUND, description: 'Topic not found' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", typeof (_d = typeof Promise !== "undefined" && Promise) === "function" ? _d : Object)
], TopicsTopicController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Update a topic by ID' }),
    (0, swagger_1.ApiResponse)({ status: common_1.HttpStatus.OK, description: 'Topic updated successfully', type: topic_response_dto_1.TopicResponseDto }),
    (0, swagger_1.ApiResponse)({ status: common_1.HttpStatus.NOT_FOUND, description: 'Topic not found' }),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true })),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_topics_topic_dto_1.UpdateTopicDto]),
    __metadata("design:returntype", typeof (_e = typeof Promise !== "undefined" && Promise) === "function" ? _e : Object)
], TopicsTopicController.prototype, "update", null);
__decorate([
    (0, common_1.Post)('/search'),
    (0, swagger_1.ApiOperation)({ summary: 'Search topics by title and/or category with sorting and pagination' }),
    (0, swagger_1.ApiBody)({ type: search_topic_dto_1.SearchTopicDto }),
    (0, swagger_1.ApiResponse)({ status: common_1.HttpStatus.OK, description: 'List of matching topics', type: [topic_response_dto_1.TopicResponseDto] }),
    (0, common_1.UsePipes)(new common_1.ValidationPipe({ transform: true })),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [search_topic_dto_1.SearchTopicDto]),
    __metadata("design:returntype", typeof (_f = typeof Promise !== "undefined" && Promise) === "function" ? _f : Object)
], TopicsTopicController.prototype, "searchTopics", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Delete a topic by ID' }),
    (0, swagger_1.ApiResponse)({ status: common_1.HttpStatus.OK, description: 'Topic deleted successfully' }),
    (0, swagger_1.ApiResponse)({ status: common_1.HttpStatus.NOT_FOUND, description: 'Topic not found' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", typeof (_g = typeof Promise !== "undefined" && Promise) === "function" ? _g : Object)
], TopicsTopicController.prototype, "remove", null);
exports.TopicsTopicController = TopicsTopicController = __decorate([
    (0, swagger_1.ApiTags)('TopicsTopic'),
    (0, common_1.Controller)('topics-topic'),
    __metadata("design:paramtypes", [topics_topic_service_1.TopicsTopicService])
], TopicsTopicController);
//# sourceMappingURL=topics-topic.controller.js.map