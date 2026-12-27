import ProfileForm from "@/components/profile/ProfileForm";
import { getAllergensFromDataset } from "@/lib/dataset";

export default function ProfilePage() {
  const allergens = getAllergensFromDataset();

  return (
    <main className="min-h-screen bg-red-600 px-4 py-10">
      <ProfileForm availableAllergens={allergens} />
    </main>
  );
}