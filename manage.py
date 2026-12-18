#!/usr/bin/env python
"""Django's command-line utility for administrative tasks."""
import os
import sys


def main():
    """Run administrative tasks."""
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ordering.settings')
    argv = list(sys.argv)
    if (
        len(argv) >= 2
        and argv[1] == 'runserver'
        and not any(not arg.startswith('-') for arg in argv[2:])
    ):
        argv.insert(2, '127.0.0.1:8010')
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Couldn't import Django. Are you sure it's installed and "
            "available on your PYTHONPATH environment variable? Did you "
            "forget to activate a virtual environment?"
        ) from exc
    execute_from_command_line(argv)


if __name__ == '__main__':
    main()
