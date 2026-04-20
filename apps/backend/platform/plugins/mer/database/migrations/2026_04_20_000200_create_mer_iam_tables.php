<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mer_roles', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 120);
            $table->string('slug', 120)->unique();
            $table->string('description', 255)->nullable();
            $table->boolean('is_system')->default(false);
            $table->timestamps();
        });

        Schema::create('mer_permissions', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 120);
            $table->string('flag', 160)->unique();
            $table->string('group_name', 80)->default('general');
            $table->string('description', 255)->nullable();
            $table->boolean('is_system')->default(false);
            $table->timestamps();
        });

        Schema::create('mer_role_permissions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('role_id')->constrained('mer_roles')->cascadeOnDelete();
            $table->foreignId('permission_id')->constrained('mer_permissions')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['role_id', 'permission_id']);
        });

        Schema::create('mer_customer_roles', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('customer_id')->constrained('mer_customers')->cascadeOnDelete();
            $table->foreignId('role_id')->constrained('mer_roles')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['customer_id', 'role_id']);
        });

        Schema::create('mer_customer_permissions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('customer_id')->constrained('mer_customers')->cascadeOnDelete();
            $table->foreignId('permission_id')->constrained('mer_permissions')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['customer_id', 'permission_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_customer_permissions');
        Schema::dropIfExists('mer_customer_roles');
        Schema::dropIfExists('mer_role_permissions');
        Schema::dropIfExists('mer_permissions');
        Schema::dropIfExists('mer_roles');
    }
};
