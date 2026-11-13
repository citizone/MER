<?php

namespace Botble\Mer\Tests;

require_once __DIR__ . '/../src/Services/TranslationDictionary.php';

use Botble\Mer\Services\TranslationDictionary;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

class TranslationDictionaryTest extends TestCase
{
    private string $directory;
    private TranslationDictionary $dictionary;

    protected function setUp(): void
    {
        $this->directory = sys_get_temp_dir() . '/mer-dictionary-test-' . bin2hex(random_bytes(8));
        mkdir($this->directory);
        file_put_contents($this->directory . '/vi.json', '{"common":{"save":"Lưu","cancel":"Hủy"}}');
        file_put_contents($this->directory . '/en.json', '{"common":{"save":"Save"}}');
        $this->dictionary = new TranslationDictionary($this->directory);
    }

    protected function tearDown(): void
    {
        foreach (glob($this->directory . '/*') ?: [] as $file) {
            unlink($file);
        }
        rmdir($this->directory);
    }

    public function test_locale_discovery_and_recursive_fallback(): void
    {
        self::assertSame(['en', 'vi'], $this->dictionary->locales());
        self::assertSame(['save' => 'Save', 'cancel' => 'Hủy'], $this->dictionary->read('en')['common']);
    }

    public function test_nested_updates_preserve_other_keys_and_utf8(): void
    {
        $this->dictionary->update('en', ['common' => ['cancel' => 'Cancel']]);
        self::assertSame(['save' => 'Save', 'cancel' => 'Cancel'], $this->dictionary->read('en')['common']);
        $this->dictionary->update('fr-FR', ['common' => ['save' => 'Enregistrer']]);
        self::assertContains('fr-FR', $this->dictionary->locales());
        self::assertSame('Lưu', $this->dictionary->read('vi')['common']['save']);
    }

    public function test_path_traversal_is_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->dictionary->update('../outside', ['unsafe' => 'value']);
    }

    public function test_non_translation_values_are_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->dictionary->update('en', ['invalid' => ['value' => true]]);
    }

    public function test_invalid_json_is_not_silently_overwritten(): void
    {
        file_put_contents($this->directory . '/en.json', '{broken');
        try {
            $this->dictionary->update('en', ['new' => 'value']);
            self::fail('Malformed JSON must be reported.');
        } catch (\JsonException) {
            self::assertSame('{broken', file_get_contents($this->directory . '/en.json'));
        }
    }

    public function test_namespaced_php_adapters_use_the_same_json_source(): void
    {
        foreach (['en', 'vi'] as $locale) {
            $path = __DIR__ . '/../resources/lang/';
            self::assertSame(json_decode(file_get_contents($path . $locale . '.json'), true), require $path . $locale . '/mer.php');
        }
    }

    public function test_runtime_overrides_preserve_bundled_frontend_translations(): void
    {
        $runtime = $this->directory . '/runtime';
        $dictionary = new TranslationDictionary($runtime, 'vi', $this->directory);
        self::assertSame('Save', $dictionary->read('en')['common']['save']);
        $dictionary->update('en', ['common' => ['cancel' => 'Cancel']]);
        self::assertSame(['save' => 'Save', 'cancel' => 'Cancel'], $dictionary->read('en')['common']);
        self::assertSame('{"common":{"save":"Save"}}', file_get_contents($this->directory . '/en.json'));
        unlink($runtime . '/en.json');
        rmdir($runtime);
    }

    public function test_new_json_locales_support_laravel_namespace_without_php_files(): void
    {
        $this->dictionary->update('fr', ['common' => ['save' => 'Enregistrer']]);
        $translator = new \Illuminate\Translation\Translator(new \Illuminate\Translation\ArrayLoader(), 'fr');
        $this->dictionary->registerWith($translator);
        self::assertSame('Enregistrer', $translator->get('plugins/mer::mer.common.save'));
        self::assertSame('Hủy', $translator->get('plugins/mer::mer.common.cancel'));
    }
}
