from django.db import migrations


def seed_categories(apps, schema_editor):
    from categories.services import seed_default_categories
    seed_default_categories()


class Migration(migrations.Migration):
    dependencies = [
        ("categories", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_categories, migrations.RunPython.noop),
    ]
