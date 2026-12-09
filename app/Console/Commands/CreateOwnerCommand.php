<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class CreateOwnerCommand extends Command
{
    protected $signature = 'oltag:create-owner
        {--name= : Full name of the store owner}
        {--email= : Email address of the store owner}
        {--password= : Password (min 10 characters; prompted securely if omitted)}';

    protected $description = 'Create or promote the Oltag Digital store owner (admin) account safely.';

    public function handle(): int
    {
        $name = $this->option('name') ?: $this->ask('Owner name', 'Oltag Owner');
        $email = $this->option('email') ?: $this->ask('Owner email');
        $password = $this->option('password') ?: $this->secret('Owner password (min 10 characters)');

        $validator = Validator::make([
            'name' => $name,
            'email' => $email,
            'password' => $password,
        ], [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'min:10'],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $user = User::query()->updateOrCreate(
            ['email' => strtolower(trim($email))],
            [
                'name' => trim($name),
                'password' => Hash::make($password),
                'role' => 'admin',
                'email_verified_at' => now(),
            ]
        );

        $this->info("Owner account ready: {$user->email} (role: {$user->role})");

        return self::SUCCESS;
    }
}
