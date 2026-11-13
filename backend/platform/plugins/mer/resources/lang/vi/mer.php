<?php

// Preserve Laravel's namespaced translation API while keeping JSON as the source.
return json_decode(file_get_contents(__DIR__ . '/../vi.json'), true, 512, JSON_THROW_ON_ERROR);
