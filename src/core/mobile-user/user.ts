export interface MobileAppUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  passwordHash: string;
  userType: string;
  createdAt: Date;
  updatedAt: Date;
}
