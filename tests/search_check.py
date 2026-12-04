#!/usr/bin/env python3
"""Автопроверка поиска (js/geo.js): tests/search-cases.json на записанных ответах tests/fixtures/ — без сети.
v70: фикстуры — живые ответы Photon / Nominatim / ru.wikipedia (сняты 05.12.2026 теми же URL, что строит geo.js), см. поле _note в них.
Запуск из корня проекта: python3 tests/search_check.py"""
import os, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__))
r = subprocess.run(['node', os.path.join(here, 'search_run.mjs')], cwd=os.path.dirname(here), timeout=60)
sys.exit(r.returncode)
