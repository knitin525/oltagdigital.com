<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(DemoCatalogSeeder::class);

        if (app()->environment(['local', 'testing'])) {
            User::updateOrCreate(
                ['email' => 'owner@oltagdigital.test'],
                [
                    'name' => 'Oltag Owner (Demo)',
                    'password' => Hash::make('OltagDemoAdmin!2026'),
                    'role' => 'admin',
                    'email_verified_at' => now(),
                ]
            );

            User::updateOrCreate(
                ['email' => 'customer@oltagdigital.test'],
                [
                    'name' => 'Aarav Sharma (Demo)',
                    'password' => Hash::make('OltagDemoUser!2026'),
                    'role' => 'customer',
                    'phone' => '+91 98765 00001',
                    'email_verified_at' => now(),
                ]
            );
        }
    }
}
