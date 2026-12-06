import { CategoriesList } from "@/components/categories/categories-list";
import { PageHeader } from "@/components/layout/page-header";

export function CategoriesPage() {
  return (
    <>
      <PageHeader title="Categories" />
      <div className="p-4 md:p-6">
        <CategoriesList />
      </div>
    </>
  );
}
