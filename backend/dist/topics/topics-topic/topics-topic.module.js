"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TopicsTopicModule = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const topics_topic_service_1 = require("./topics-topic.service");
const topics_topic_controller_1 = require("./topics-topic.controller");
const topics_schema_1 = require("./schemas/topics.schema");
let TopicsTopicModule = class TopicsTopicModule {
};
exports.TopicsTopicModule = TopicsTopicModule;
exports.TopicsTopicModule = TopicsTopicModule = __decorate([
    (0, common_1.Module)({
        imports: [mongoose_1.MongooseModule.forFeature([{ name: topics_schema_1.Topic.name, schema: topics_schema_1.TopicSchema }])],
        controllers: [topics_topic_controller_1.TopicsTopicController],
        providers: [topics_topic_service_1.TopicsTopicService],
        exports: [topics_topic_service_1.TopicsTopicService],
    })
], TopicsTopicModule);
//# sourceMappingURL=topics-topic.module.js.map