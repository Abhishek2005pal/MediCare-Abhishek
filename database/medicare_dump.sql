-- phpMyAdmin SQL Dump
-- version 4.7.1
-- https://www.phpmyadmin.net/
--
-- Host: sql12.freesqldatabase.com
-- Generation Time: Dec 07, 2026 at 07:45 AM
-- Server version: 5.5.62-0ubuntu0.14.04.1
-- PHP Version: 7.0.33-0ubuntu0.16.04.16

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET AUTOCOMMIT = 0;
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `sql12842083`
--

-- --------------------------------------------------------

--
-- Table structure for table `appointments`
--

DROP TABLE IF EXISTS `appointments`;
CREATE TABLE `appointments` (
  `id` int(10) UNSIGNED NOT NULL,
  `patient_id` int(10) UNSIGNED NOT NULL,
  `doctor_id` int(10) UNSIGNED NOT NULL,
  `appointment_date` date NOT NULL,
  `slot_time` time NOT NULL,
  `reason` text COLLATE utf8mb4_unicode_ci,
  `status` enum('CONFIRMED','COMPLETED','CANCELLED','NO_SHOW') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CONFIRMED',
  `active_slot` tinyint(4) DEFAULT '1' COMMENT '1 while not cancelled; NULL when cancelled',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `appointments`
--

INSERT INTO `appointments` (`id`, `patient_id`, `doctor_id`, `appointment_date`, `slot_time`, `reason`, `status`, `active_slot`, `created_at`, `updated_at`) VALUES
(1, 1, 1, '2026-11-23', '10:00:00', 'Routine cardiac follow-up.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(2, 2, 1, '2026-11-10', '10:30:00', 'Blood pressure and heart health review.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(3, 2, 2, '2026-11-25', '11:00:00', 'Skin irritation consultation.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(4, 3, 2, '2026-11-15', '11:30:00', 'Seasonal skin allergy review.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(5, 3, 3, '2026-11-27', '09:30:00', 'Pediatric consultation for family member.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(6, 4, 3, '2026-11-17', '10:00:00', 'Routine pediatric follow-up for family member.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(7, 4, 4, '2026-11-30', '14:30:00', 'Knee discomfort review.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(8, 5, 4, '2026-11-20', '15:00:00', 'Shoulder mobility assessment.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(9, 5, 5, '2026-11-24', '10:30:00', 'General health consultation.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(10, 1, 5, '2026-11-14', '11:00:00', 'Preventive health check.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(11, 1, 6, '2026-11-28', '15:00:00', 'Headache assessment.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(12, 2, 6, '2026-11-18', '15:30:00', 'Neurology follow-up consultation.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(13, 1, 5, '2026-12-05', '09:00:00', 'General consultation.', 'CONFIRMED', 1, '2026-12-05 11:46:23', NULL),
(14, 2, 5, '2026-12-05', '09:30:00', 'Seasonal allergy consultation.', 'CONFIRMED', 1, '2026-12-05 11:46:23', NULL),
(15, 3, 5, '2026-12-05', '10:00:00', 'Routine consultation; later cancelled.', 'CANCELLED', NULL, '2026-12-05 11:46:23', NULL),
(16, 4, 5, '2026-12-05', '10:00:00', 'General consultation for an available slot.', 'CONFIRMED', 1, '2026-12-05 11:46:23', NULL),
(17, 5, 5, '2026-12-06', '11:00:00', 'Follow-up consultation.', 'CONFIRMED', 1, '2026-12-05 11:46:23', NULL),
(18, 1, 5, '2026-12-06', '11:30:00', 'General health review.', 'CONFIRMED', 1, '2026-12-05 11:46:23', NULL),
(19, 3, 5, '2026-12-02', '15:00:00', 'Missed general consultation.', 'NO_SHOW', 1, '2026-12-05 11:46:23', NULL),
(20, 1, 1, '2026-12-03', '11:00:00', 'Completed cardiac follow-up awaiting a review.', 'COMPLETED', 1, '2026-12-05 11:46:23', NULL),
(21, 1, 1, '2026-12-16', '12:30:00', 'i have a fever', 'CONFIRMED', 1, '2026-12-05 11:51:56', NULL),
(22, 1, 6, '2026-12-24', '12:30:00', 'I have a problem in neuron', 'CONFIRMED', 1, '2026-12-06 12:16:51', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `doctors`
--

DROP TABLE IF EXISTS `doctors`;
CREATE TABLE `doctors` (
  `id` int(10) UNSIGNED NOT NULL,
  `user_id` int(10) UNSIGNED NOT NULL,
  `specialization` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `qualifications` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `experience_years` smallint(5) UNSIGNED NOT NULL DEFAULT '0',
  `consultation_fee` decimal(10,2) UNSIGNED NOT NULL DEFAULT '0.00',
  `rating` decimal(3,2) UNSIGNED NOT NULL DEFAULT '0.00',
  `bio` text COLLATE utf8mb4_unicode_ci,
  `timings` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_available` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `doctors`
--

INSERT INTO `doctors` (`id`, `user_id`, `specialization`, `qualifications`, `experience_years`, `consultation_fee`, `rating`, `bio`, `timings`, `is_available`, `created_at`, `updated_at`) VALUES
(1, 2, 'Cardiologist', 'MBBS, MD (General Medicine), DM (Cardiology)', 14, '850.00', '4.90', 'Experienced in preventive cardiology, hypertension, and heart health.', '{\"days\":[\"MON\",\"TUE\",\"WED\",\"THU\",\"FRI\"],\"start\":\"10:00\",\"end\":\"17:00\",\"slotMinutes\":30,\"lunch\":[\"13:00\",\"14:00\"]}', 1, '2026-12-05 11:46:23', NULL),
(2, 3, 'Dermatologist', 'MBBS, MD (Dermatology)', 11, '750.00', '4.80', 'Treats common skin, hair, and allergy conditions with a patient-first approach.', '{\"days\":[\"MON\",\"TUE\",\"WED\",\"THU\",\"SAT\"],\"start\":\"09:30\",\"end\":\"16:30\",\"slotMinutes\":30,\"lunch\":[\"13:00\",\"14:00\"]}', 1, '2026-12-05 11:46:23', NULL),
(3, 4, 'Pediatrician', 'MBBS, DCH, MD (Pediatrics)', 9, '650.00', '4.90', 'Provides preventive care, vaccinations, and general pediatric consultations.', '{\"days\":[\"MON\",\"TUE\",\"WED\",\"THU\",\"FRI\",\"SAT\"],\"start\":\"09:00\",\"end\":\"15:00\",\"slotMinutes\":30,\"lunch\":[\"12:30\",\"13:30\"]}', 1, '2026-12-05 11:46:23', NULL),
(4, 5, 'Orthopedic', 'MBBS, MS (Orthopedics)', 12, '700.00', '4.70', 'Focuses on joint care, sports injuries, and non-operative musculoskeletal treatment.', '{\"days\":[\"MON\",\"TUE\",\"WED\",\"FRI\",\"SAT\"],\"start\":\"11:00\",\"end\":\"18:00\",\"slotMinutes\":30,\"lunch\":[\"14:00\",\"15:00\"]}', 1, '2026-12-05 11:46:23', NULL),
(5, 6, 'General Physician', 'MBBS, MD (Family Medicine)', 8, '500.00', '4.80', 'Offers primary care and preventive consultations through a seven-day clinic roster.', '{\"days\":[\"MON\",\"TUE\",\"WED\",\"THU\",\"FRI\",\"SAT\",\"SUN\"],\"start\":\"09:00\",\"end\":\"17:00\",\"slotMinutes\":30,\"lunch\":[\"13:00\",\"14:00\"]}', 1, '2026-12-05 11:46:23', NULL),
(6, 7, 'Neurologist', 'MBBS, MD (General Medicine), DM (Neurology)', 10, '900.00', '4.80', 'Experienced in evaluating headaches, nerve disorders, and common neurological symptoms.', '{\"days\":[\"MON\",\"WED\",\"THU\",\"FRI\",\"SAT\"],\"start\":\"10:00\",\"end\":\"16:00\",\"slotMinutes\":30,\"lunch\":[\"13:00\",\"14:00\"]}', 1, '2026-12-05 11:46:23', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `lab_bookings`
--

DROP TABLE IF EXISTS `lab_bookings`;
CREATE TABLE `lab_bookings` (
  `id` int(10) UNSIGNED NOT NULL,
  `patient_id` int(10) UNSIGNED NOT NULL,
  `lab_test_id` int(10) UNSIGNED NOT NULL,
  `doctor_id` int(10) UNSIGNED DEFAULT NULL,
  `booking_date` datetime NOT NULL,
  `status` enum('BOOKED','SAMPLE_COLLECTED','REPORT_READY') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'BOOKED',
  `report_url` varchar(2048) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `lab_bookings`
--

INSERT INTO `lab_bookings` (`id`, `patient_id`, `lab_test_id`, `doctor_id`, `booking_date`, `status`, `report_url`, `created_at`, `updated_at`) VALUES
(1, 1, 1, 5, '2026-12-05 10:00:00', 'BOOKED', NULL, '2026-12-05 11:46:24', NULL),
(2, 2, 2, 5, '2026-12-06 09:00:00', 'BOOKED', NULL, '2026-12-05 11:46:24', NULL),
(3, 3, 3, 3, '2026-12-01 09:00:00', 'REPORT_READY', 'https://reports.medicare.invalid/labs/demo-hba1c-report.pdf', '2026-12-05 11:46:24', NULL),
(4, 4, 4, 4, '2026-12-05 11:00:00', 'REPORT_READY', '/api/lab-bookings/4/report', '2026-12-05 11:46:24', '2026-12-05 08:00:50');

-- --------------------------------------------------------

--
-- Table structure for table `lab_tests`
--

DROP TABLE IF EXISTS `lab_tests`;
CREATE TABLE `lab_tests` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `price` decimal(10,2) UNSIGNED NOT NULL DEFAULT '0.00',
  `turnaround_hours` smallint(5) UNSIGNED NOT NULL DEFAULT '24',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `lab_tests`
--

INSERT INTO `lab_tests` (`id`, `name`, `description`, `price`, `turnaround_hours`, `created_at`, `updated_at`) VALUES
(1, 'CBC', 'Complete blood count.', '450.00', 8, '2026-12-05 11:46:23', NULL),
(2, 'Lipid Profile', 'Measures common blood lipid levels.', '850.00', 24, '2026-12-05 11:46:23', NULL),
(3, 'HbA1c', 'Estimates average blood glucose over recent months.', '650.00', 24, '2026-12-05 11:46:23', NULL),
(4, 'LFT', 'Liver function test panel.', '750.00', 24, '2026-12-05 11:46:23', NULL),
(5, 'Thyroid Profile', 'Thyroid stimulating hormone and related measurements.', '600.00', 24, '2026-12-05 11:46:23', NULL),
(6, 'Vitamin D', 'Measures 25-hydroxy vitamin D levels.', '900.00', 36, '2026-12-05 11:46:23', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `medicines`
--

DROP TABLE IF EXISTS `medicines`;
CREATE TABLE `medicines` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `price` decimal(10,2) UNSIGNED NOT NULL DEFAULT '0.00',
  `stock` int(10) UNSIGNED NOT NULL DEFAULT '0',
  `expiry_date` date DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `medicines`
--

INSERT INTO `medicines` (`id`, `name`, `category`, `description`, `price`, `stock`, `expiry_date`, `is_active`, `created_at`, `updated_at`) VALUES
(1, 'Paracetamol 500 mg', 'Analgesic', 'For short-term relief of pain and fever.', '25.00', 117, '2027-12-05', 1, '2026-12-05 11:46:23', NULL),
(2, 'Amoxicillin 500 mg', 'Antibiotic', 'Prescription antibiotic capsules.', '85.00', 45, '2027-10-01', 1, '2026-12-05 11:46:23', '2026-12-06 04:17:43'),
(3, 'Cetirizine 10 mg', 'Antihistamine', 'For relief of common allergy symptoms.', '35.00', 5, '2027-08-02', 1, '2026-12-05 11:46:23', NULL),
(4, 'Omeprazole 20 mg', 'Gastrointestinal', 'Capsules for acid-related conditions.', '60.00', 2, '2027-06-03', 1, '2026-12-05 11:46:23', '2026-12-05 04:06:26'),
(5, 'Amlodipine 5 mg', 'Cardiovascular', 'Prescription medicine for blood pressure management.', '55.00', 30, '2027-10-31', 1, '2026-12-05 11:46:23', NULL),
(6, 'Metformin 500 mg', 'Diabetes care', 'Prescription medicine for blood glucose management.', '40.00', 90, '2027-09-11', 1, '2026-12-05 11:46:23', NULL),
(7, 'Atorvastatin 10 mg', 'Cardiovascular', 'Prescription medicine for cholesterol management.', '110.00', 36, '2027-10-11', 1, '2026-12-05 11:46:23', NULL),
(8, 'Azithromycin 500 mg', 'Antibiotic', 'Prescription antibiotic tablets.', '95.00', 22, '2027-09-01', 1, '2026-12-05 11:46:23', NULL),
(9, 'Pantoprazole 40 mg', 'Gastrointestinal', 'Tablets for acid-related conditions.', '75.00', 50, '2027-11-20', 1, '2026-12-05 11:46:23', NULL),
(10, 'Vitamin D3 60000 IU', 'Supplement', 'High-strength vitamin D3 capsules.', '120.00', 44, '2027-10-21', 1, '2026-12-05 11:46:23', NULL),
(11, 'ORS Sachet', 'Rehydration', 'Oral rehydration salts sachet.', '20.00', 100, '2028-01-29', 1, '2026-12-05 11:46:23', NULL),
(12, 'Ibuprofen 400 mg', 'Analgesic', 'For short-term relief of pain and inflammation.', '45.00', 72, '2027-08-22', 1, '2026-12-05 11:46:23', NULL),
(13, 'Montelukast 10 mg', 'Respiratory', 'Prescription medicine for selected respiratory allergies.', '80.00', 27, '2027-09-21', 1, '2026-12-05 11:46:23', NULL),
(14, 'Calcium + Vitamin D3', 'Supplement', 'Calcium and vitamin D3 tablets.', '90.00', 50, '2027-11-10', 1, '2026-12-05 11:46:23', NULL),
(15, 'Insulin Glargine Pen', 'Diabetes care', 'Refrigerated prescription insulin pen.', '650.00', 12, '2027-04-04', 1, '2026-12-05 11:46:23', NULL),
(16, 'Salbutamol Inhaler', 'Respiratory', 'Metered-dose inhaler for prescribed respiratory care.', '180.00', 18, '2027-07-23', 1, '2026-12-05 11:46:23', NULL),
(17, 'Cough Syrup 100 ml', 'Cough and cold', 'Sugar-free cough syrup.', '110.00', 31, '2027-06-23', 1, '2026-12-05 11:46:23', NULL),
(18, 'Expired Zinc Sulphate Tablets', 'Supplement', 'Expired stock retained for pharmacist expiry-warning checks.', '30.00', 14, '2026-11-05', 1, '2026-12-05 11:46:23', NULL),
(19, 'Paracetamol', 'Cough and cold', NULL, '674.00', 10, '2029-11-22', 1, '2026-12-05 12:07:30', NULL),
(20, 'Paracetamol', 'Antihistamine', NULL, '780.00', 7, '2026-12-31', 1, '2026-12-05 12:08:41', NULL),
(21, 'dolo35', 'Cough and cold', NULL, '325.00', 1, '2027-10-26', 1, '2026-12-05 12:10:30', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `orders`
--

DROP TABLE IF EXISTS `orders`;
CREATE TABLE `orders` (
  `id` int(10) UNSIGNED NOT NULL,
  `patient_id` int(10) UNSIGNED NOT NULL,
  `prescription_id` int(10) UNSIGNED DEFAULT NULL,
  `total_amount` decimal(10,2) UNSIGNED NOT NULL DEFAULT '0.00',
  `status` enum('PENDING','DELIVERED','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `orders`
--

INSERT INTO `orders` (`id`, `patient_id`, `prescription_id`, `total_amount`, `status`, `created_at`, `updated_at`) VALUES
(1, 1, 1, '125.00', 'DELIVERED', '2026-11-29 11:46:24', NULL),
(2, 2, 2, '115.00', 'DELIVERED', '2026-12-04 11:46:24', '2026-12-05 04:05:50'),
(3, 3, 3, '110.00', 'DELIVERED', '2026-12-01 11:46:24', NULL),
(4, 1, NULL, '170.00', 'PENDING', '2026-12-06 12:17:43', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `order_items`
--

DROP TABLE IF EXISTS `order_items`;
CREATE TABLE `order_items` (
  `id` int(10) UNSIGNED NOT NULL,
  `order_id` int(10) UNSIGNED NOT NULL,
  `medicine_id` int(10) UNSIGNED NOT NULL,
  `qty` int(10) UNSIGNED NOT NULL,
  `price` decimal(10,2) UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `order_items`
--

INSERT INTO `order_items` (`id`, `order_id`, `medicine_id`, `qty`, `price`, `created_at`) VALUES
(1, 1, 1, 2, '25.00', '2026-12-05 11:46:24'),
(2, 1, 9, 1, '75.00', '2026-12-05 11:46:24'),
(3, 2, 3, 1, '35.00', '2026-12-05 11:46:24'),
(4, 2, 13, 1, '80.00', '2026-12-05 11:46:24'),
(5, 3, 2, 1, '85.00', '2026-12-05 11:46:24'),
(6, 3, 1, 1, '25.00', '2026-12-05 11:46:24'),
(7, 4, 2, 2, '85.00', '2026-12-06 12:17:44');

-- --------------------------------------------------------

--
-- Table structure for table `patients`
--

DROP TABLE IF EXISTS `patients`;
CREATE TABLE `patients` (
  `id` int(10) UNSIGNED NOT NULL,
  `user_id` int(10) UNSIGNED NOT NULL,
  `age` tinyint(3) UNSIGNED DEFAULT NULL,
  `gender` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `blood_group` varchar(4) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` text COLLATE utf8mb4_unicode_ci,
  `allergies` text COLLATE utf8mb4_unicode_ci,
  `emergency_contact` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `patients`
--

INSERT INTO `patients` (`id`, `user_id`, `age`, `gender`, `blood_group`, `address`, `allergies`, `emergency_contact`, `created_at`, `updated_at`) VALUES
(1, 8, 29, 'Female', 'O+', 'Andheri East, Mumbai', 'No known drug allergies', '9876500108', '2026-12-05 11:46:23', NULL),
(2, 9, 42, 'Male', 'B+', 'Indiranagar, Bengaluru', 'Seasonal pollen allergy', '9876500109', '2026-12-05 11:46:23', NULL),
(3, 10, 34, 'Female', 'A+', 'Adyar, Chennai', 'No known drug allergies', '9876500110', '2026-12-05 11:46:23', NULL),
(4, 11, 56, 'Male', 'AB+', 'Koregaon Park, Pune', 'Penicillin allergy', '9876500111', '2026-12-05 11:46:23', NULL),
(5, 12, 23, 'Female', 'A-', 'Salt Lake, Kolkata', 'No known drug allergies', '9876500112', '2026-12-05 11:46:23', NULL),
(6, 14, NULL, NULL, NULL, NULL, NULL, NULL, '2026-12-06 12:22:08', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `prescriptions`
--

DROP TABLE IF EXISTS `prescriptions`;
CREATE TABLE `prescriptions` (
  `id` int(10) UNSIGNED NOT NULL,
  `appointment_id` int(10) UNSIGNED NOT NULL,
  `doctor_id` int(10) UNSIGNED NOT NULL,
  `patient_id` int(10) UNSIGNED NOT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `prescriptions`
--

INSERT INTO `prescriptions` (`id`, `appointment_id`, `doctor_id`, `patient_id`, `notes`, `created_at`, `updated_at`) VALUES
(1, 1, 1, 1, 'Follow the treatment plan and maintain a regular follow-up schedule.', '2026-11-23 11:46:23', NULL),
(2, 3, 2, 2, 'Use the prescribed treatment as directed and avoid known skin triggers.', '2026-11-25 11:46:23', NULL),
(3, 5, 3, 3, 'Complete the prescribed course and arrange a follow-up if symptoms persist.', '2026-11-27 11:46:23', NULL),
(4, 7, 4, 4, 'Follow the mobility plan and return for review if discomfort worsens.', '2026-11-30 11:46:23', NULL),
(5, 9, 5, 5, 'Maintain hydration and follow the general wellness advice discussed.', '2026-11-24 11:46:23', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `prescription_items`
--

DROP TABLE IF EXISTS `prescription_items`;
CREATE TABLE `prescription_items` (
  `id` int(10) UNSIGNED NOT NULL,
  `prescription_id` int(10) UNSIGNED NOT NULL,
  `medicine_id` int(10) UNSIGNED NOT NULL,
  `dose` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `frequency` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `duration` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` int(10) UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `prescription_items`
--

INSERT INTO `prescription_items` (`id`, `prescription_id`, `medicine_id`, `dose`, `frequency`, `duration`, `quantity`, `created_at`, `updated_at`) VALUES
(1, 1, 1, '500 mg', 'As directed', '3 days', 6, '2026-12-05 11:46:23', NULL),
(2, 1, 9, '40 mg', 'Once daily', '14 days', 14, '2026-12-05 11:46:23', NULL),
(3, 1, 10, '60000 IU', 'Once weekly', '4 weeks', 4, '2026-12-05 11:46:23', NULL),
(4, 2, 3, '10 mg', 'Once daily', '5 days', 5, '2026-12-05 11:46:23', NULL),
(5, 2, 13, '10 mg', 'Once daily', '7 days', 7, '2026-12-05 11:46:23', NULL),
(6, 3, 2, '500 mg', 'As directed', '5 days', 15, '2026-12-05 11:46:23', NULL),
(7, 3, 1, '500 mg', 'As directed', '3 days', 6, '2026-12-05 11:46:23', NULL),
(8, 4, 12, '400 mg', 'As directed', '3 days', 6, '2026-12-05 11:46:23', NULL),
(9, 4, 14, 'One tablet', 'Once daily', '30 days', 30, '2026-12-05 11:46:23', NULL),
(10, 5, 5, '5 mg', 'Once daily', '30 days', 30, '2026-12-05 11:46:23', NULL),
(11, 5, 6, '500 mg', 'As directed', '30 days', 30, '2026-12-05 11:46:23', NULL),
(12, 5, 9, '40 mg', 'Once daily', '14 days', 14, '2026-12-05 11:46:23', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `reviews`
--

DROP TABLE IF EXISTS `reviews`;
CREATE TABLE `reviews` (
  `id` int(10) UNSIGNED NOT NULL,
  `appointment_id` int(10) UNSIGNED NOT NULL,
  `doctor_id` int(10) UNSIGNED NOT NULL,
  `patient_id` int(10) UNSIGNED NOT NULL,
  `rating` tinyint(3) UNSIGNED NOT NULL,
  `comment` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `reviews`
--

INSERT INTO `reviews` (`id`, `appointment_id`, `doctor_id`, `patient_id`, `rating`, `comment`, `created_at`) VALUES
(1, 1, 1, 1, 5, 'Clear explanation and thoughtful follow-up.', '2026-11-24 11:46:24'),
(2, 2, 1, 2, 5, 'Professional consultation and helpful advice.', '2026-11-11 11:46:24'),
(3, 3, 2, 2, 5, 'Careful assessment and practical skin-care guidance.', '2026-11-26 11:46:24'),
(4, 4, 2, 3, 4, 'Friendly consultation with clear next steps.', '2026-11-16 11:46:24'),
(5, 5, 3, 3, 5, 'Patient and reassuring during the consultation.', '2026-11-28 11:46:24'),
(6, 6, 3, 4, 5, 'Helpful answers and a thorough follow-up plan.', '2026-11-18 11:46:24'),
(7, 7, 4, 4, 5, 'Explained the mobility plan in a very clear way.', '2026-12-01 11:46:24'),
(8, 8, 4, 5, 4, 'Professional review and useful recovery guidance.', '2026-11-21 11:46:24'),
(9, 9, 5, 5, 5, 'Welcoming, thorough, and attentive.', '2026-11-25 11:46:24'),
(10, 10, 5, 1, 4, 'Useful preventive advice and a smooth visit.', '2026-11-15 11:46:24'),
(11, 11, 6, 1, 5, 'Listened carefully and explained the options.', '2026-11-29 11:46:24'),
(12, 12, 6, 2, 5, 'Clear answers and a considerate consultation.', '2026-11-19 11:46:24');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` enum('ADMIN','DOCTOR','PATIENT','PHARMACIST') COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `name`, `email`, `password_hash`, `phone`, `role`, `is_active`, `created_at`, `updated_at`) VALUES
(1, 'MediCare Admin', 'admin@medicare.in', '$2b$10$okNTapSKif/gX37QA52iy.iXdeT.fd/pegXFDLvahQcEXGHkreRo.', '9876500001', 'ADMIN', 1, '2026-12-05 11:46:23', NULL),
(2, 'Dr. Ananya Rao', 'dr.rao@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500002', 'DOCTOR', 1, '2026-12-05 11:46:23', NULL),
(3, 'Dr. Vikram Khan', 'dr.vikram.khan@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500003', 'DOCTOR', 1, '2026-12-05 11:46:23', NULL),
(4, 'Dr. Meera Iyer', 'dr.meera.iyer@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500004', 'DOCTOR', 1, '2026-12-05 11:46:23', NULL),
(5, 'Dr. Arjun Nair', 'dr.arjun.nair@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500005', 'DOCTOR', 1, '2026-12-05 11:46:23', NULL),
(6, 'Dr. Kavya Shah', 'dr.kavya.shah@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500006', 'DOCTOR', 1, '2026-12-05 11:46:23', NULL),
(7, 'Dr. Rohit Das', 'dr.rohit.das@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500007', 'DOCTOR', 1, '2026-12-05 11:46:23', NULL),
(8, 'Priya Sharma', 'priya@medicare.in', '$2b$10$9/YtvawhoOfw.CX1.D0jBuYUnQUje/kzDLeXjwTbFL93gyD3m.kWC', '9876500008', 'PATIENT', 1, '2026-12-05 11:46:23', NULL),
(9, 'Rahul Verma', 'rahul.verma@medicare.in', '$2b$10$9/YtvawhoOfw.CX1.D0jBuYUnQUje/kzDLeXjwTbFL93gyD3m.kWC', '9876500009', 'PATIENT', 1, '2026-12-05 11:46:23', NULL),
(10, 'Aditi Kapoor', 'aditi.kapoor@medicare.in', '$2b$10$9/YtvawhoOfw.CX1.D0jBuYUnQUje/kzDLeXjwTbFL93gyD3m.kWC', '9876500010', 'PATIENT', 1, '2026-12-05 11:46:23', NULL),
(11, 'Sanjay Patel', 'sanjay.patel@medicare.in', '$2b$10$9/YtvawhoOfw.CX1.D0jBuYUnQUje/kzDLeXjwTbFL93gyD3m.kWC', '9876500011', 'PATIENT', 1, '2026-12-05 11:46:23', NULL),
(12, 'Neha Singh', 'neha.singh@medicare.in', '$2b$10$9/YtvawhoOfw.CX1.D0jBuYUnQUje/kzDLeXjwTbFL93gyD3m.kWC', '9876500012', 'PATIENT', 1, '2026-12-05 11:46:23', NULL),
(13, 'MediCare Pharmacy', 'pharma@medicare.in', '$2b$10$gDEySldG360EtehKiu/X5u1EQe8XOTk86pIH9QL1C7Tn6YE6aDA5C', '9876500013', 'PHARMACIST', 1, '2026-12-05 11:46:23', NULL),

--
-- Indexes for dumped tables
--

--
-- Indexes for table `appointments`
--
ALTER TABLE `appointments`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_appointments_active_slot` (`doctor_id`,`appointment_date`,`slot_time`,`active_slot`),
  ADD KEY `idx_appointments_doctor_date` (`doctor_id`,`appointment_date`),
  ADD KEY `idx_appointments_patient` (`patient_id`);

--
-- Indexes for table `doctors`
--
ALTER TABLE `doctors`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_doctors_user_id` (`user_id`),
  ADD KEY `idx_doctors_specialization` (`specialization`);

--
-- Indexes for table `lab_bookings`
--
ALTER TABLE `lab_bookings`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_lab_bookings_patient` (`patient_id`),
  ADD KEY `idx_lab_bookings_lab_test` (`lab_test_id`),
  ADD KEY `idx_lab_bookings_doctor` (`doctor_id`);

--
-- Indexes for table `lab_tests`
--
ALTER TABLE `lab_tests`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `medicines`
--
ALTER TABLE `medicines`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_medicines_name` (`name`);

--
-- Indexes for table `orders`
--
ALTER TABLE `orders`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_orders_patient` (`patient_id`),
  ADD KEY `idx_orders_prescription` (`prescription_id`);

--
-- Indexes for table `order_items`
--
ALTER TABLE `order_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_order_items_medicine` (`medicine_id`),
  ADD KEY `fk_order_items_order` (`order_id`);

--
-- Indexes for table `patients`
--
ALTER TABLE `patients`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_patients_user_id` (`user_id`);

--
-- Indexes for table `prescriptions`
--
ALTER TABLE `prescriptions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_prescriptions_appointment_id` (`appointment_id`),
  ADD KEY `idx_prescriptions_doctor` (`doctor_id`),
  ADD KEY `idx_prescriptions_patient` (`patient_id`);

--
-- Indexes for table `prescription_items`
--
ALTER TABLE `prescription_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_prescription_items_medicine` (`medicine_id`),
  ADD KEY `fk_prescription_items_prescription` (`prescription_id`);

--
-- Indexes for table `reviews`
--
ALTER TABLE `reviews`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_reviews_appointment_id` (`appointment_id`),
  ADD KEY `idx_reviews_doctor` (`doctor_id`),
  ADD KEY `idx_reviews_patient` (`patient_id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_users_email` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `appointments`
--
ALTER TABLE `appointments`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=23;
--
-- AUTO_INCREMENT for table `doctors`
--
ALTER TABLE `doctors`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;
--
-- AUTO_INCREMENT for table `lab_bookings`
--
ALTER TABLE `lab_bookings`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;
--
-- AUTO_INCREMENT for table `lab_tests`
--
ALTER TABLE `lab_tests`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;
--
-- AUTO_INCREMENT for table `medicines`
--
ALTER TABLE `medicines`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=22;
--
-- AUTO_INCREMENT for table `orders`
--
ALTER TABLE `orders`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;
--
-- AUTO_INCREMENT for table `order_items`
--
ALTER TABLE `order_items`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;
--
-- AUTO_INCREMENT for table `patients`
--
ALTER TABLE `patients`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;
--
-- AUTO_INCREMENT for table `prescriptions`
--
ALTER TABLE `prescriptions`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;
--
-- AUTO_INCREMENT for table `prescription_items`
--
ALTER TABLE `prescription_items`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;
--
-- AUTO_INCREMENT for table `reviews`
--
ALTER TABLE `reviews`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;
--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;
--
-- Constraints for dumped tables
--

--
-- Constraints for table `appointments`
--
ALTER TABLE `appointments`
  ADD CONSTRAINT `fk_appointments_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_appointments_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `doctors` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `doctors`
--
ALTER TABLE `doctors`
  ADD CONSTRAINT `fk_doctors_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `lab_bookings`
--
ALTER TABLE `lab_bookings`
  ADD CONSTRAINT `fk_lab_bookings_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_lab_bookings_lab_test` FOREIGN KEY (`lab_test_id`) REFERENCES `lab_tests` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_lab_bookings_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `doctors` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `orders`
--
ALTER TABLE `orders`
  ADD CONSTRAINT `fk_orders_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_orders_prescription` FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `order_items`
--
ALTER TABLE `order_items`
  ADD CONSTRAINT `fk_order_items_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_order_items_medicine` FOREIGN KEY (`medicine_id`) REFERENCES `medicines` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `patients`
--
ALTER TABLE `patients`
  ADD CONSTRAINT `fk_patients_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `prescriptions`
--
ALTER TABLE `prescriptions`
  ADD CONSTRAINT `fk_prescriptions_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_prescriptions_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `doctors` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_prescriptions_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `prescription_items`
--
ALTER TABLE `prescription_items`
  ADD CONSTRAINT `fk_prescription_items_prescription` FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_prescription_items_medicine` FOREIGN KEY (`medicine_id`) REFERENCES `medicines` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `reviews`
--
ALTER TABLE `reviews`
  ADD CONSTRAINT `fk_reviews_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_reviews_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `doctors` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_reviews_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
